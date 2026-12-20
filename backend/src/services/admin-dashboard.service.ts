import { Order } from '../models/Order.js'
import { Product } from '../models/Product.js'
import { User } from '../models/User.js'
import { AnalyticsEvent } from '../models/AnalyticsEvent.js'
import { Visitor } from '../models/Visitor.js'

export interface DateWindow {
  start: Date
  end: Date
  label: string
}

export function parseDateWindow(range?: string, customStart?: string, customEnd?: string): DateWindow {
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  switch (range) {
    case 'today':
      return { start: todayStart, end: now, label: 'Today' }
    case 'yesterday': {
      const yStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000)
      const yEnd = new Date(todayStart.getTime() - 1)
      return { start: yStart, end: yEnd, label: 'Yesterday' }
    }
    case '7d':
      return { start: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), end: now, label: 'Last 7 Days' }
    case '90d':
      return { start: new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000), end: now, label: 'Last 90 Days' }
    case 'year':
      return { start: new Date(now.getFullYear(), 0, 1), end: now, label: 'This Year' }
    case 'custom': {
      const start = customStart ? new Date(customStart) : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      const end = customEnd ? new Date(customEnd) : now
      return { start, end, label: 'Custom Range' }
    }
    case '30d':
    default:
      return { start: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000), end: now, label: 'Last 30 Days' }
  }
}

export async function getDashboardOverview(window: DateWindow) {
  const { start, end } = window
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  const [
    allVisitorsCount,
    todayVisitorsCount,
    pageViewsCount,
    visitorsInWindow,
  ] = await Promise.all([
    Visitor.countDocuments(),
    Visitor.countDocuments({ lastSeenAt: { $gte: todayStart } }),
    AnalyticsEvent.countDocuments({ eventType: 'page_view', occurredAt: { $gte: start, $lte: end } }),
    Visitor.find({ lastSeenAt: { $gte: start, $lte: end } }).select('firstSeenAt lastSeenAt').lean(),
  ])

  const newVisitorsCount = visitorsInWindow.filter((v: { firstSeenAt: Date }) => new Date(v.firstSeenAt) >= start && new Date(v.firstSeenAt) <= end).length
  const totalVisitorsInWindow = visitorsInWindow.length
  const returningVisitorsCount = Math.max(0, totalVisitorsInWindow - newVisitorsCount)

  const ordersInWindow = await Order.find({ createdAt: { $gte: start, $lte: end } }).lean()
  const paidOrders = ordersInWindow.filter((o) => o.paymentStatus === 'Paid' || o.orderStatus === 'Delivered')
  const completedOrders = ordersInWindow.filter((o) => o.orderStatus === 'Delivered')
  const pendingOrders = ordersInWindow.filter((o) => ['Pending', 'Confirmed', 'Processing'].includes(o.orderStatus))

  const totalRevenue = paidOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0)
  const totalDiscounts = paidOrders.reduce((sum, o) => sum + (o.discount || 0), 0)

  let totalCogs = 0
  for (const order of paidOrders) {
    for (const item of order.items) {
      totalCogs += (item.costPrice ?? 0) * item.quantity
    }
  }
  const grossProfit = Math.max(0, totalRevenue - totalCogs)
  const averageOrderValue = paidOrders.length > 0 ? Math.round(totalRevenue / paidOrders.length) : 0

  const [totalProducts, activeProducts, outOfStockProducts, lowStockProducts] = await Promise.all([
    Product.countDocuments(),
    Product.countDocuments({ isActive: true }),
    Product.countDocuments({ isActive: true, stock: 0 }),
    Product.countDocuments({
      isActive: true,
      stock: { $gt: 0 },
      $expr: { $lte: ['$stock', '$lowStockThreshold'] },
    }),
  ])

  return {
    window: { start, end, label: window.label },
    website: {
      totalVisitors: allVisitorsCount,
      todayVisitors: todayVisitorsCount,
      newVisitors: newVisitorsCount,
      returningVisitors: returningVisitorsCount,
      visitorsInWindow: totalVisitorsInWindow,
      pageViews: pageViewsCount,
    },
    sales: {
      totalRevenue,
      grossProfit,
      totalOrders: ordersInWindow.length,
      paidOrdersCount: paidOrders.length,
      completedOrdersCount: completedOrders.length,
      pendingOrdersCount: pendingOrders.length,
      averageOrderValue,
      totalDiscounts,
      totalCogs,
      grossProfitMargin: totalRevenue > 0 ? Math.round((grossProfit / totalRevenue) * 100) : 0,
    },
    products: {
      total: totalProducts,
      active: activeProducts,
      outOfStock: outOfStockProducts,
      lowStock: lowStockProducts,
    },
  }
}

export async function getSalesTimeseries(window: DateWindow) {
  const { start, end } = window
  const orders = await Order.find({
    createdAt: { $gte: start, $lte: end },
  }).select('createdAt totalAmount paymentStatus orderStatus items discount').lean()

  const map = new Map<string, { date: string; revenue: number; orders: number; completed: number; profit: number }>()

  const current = new Date(start)
  while (current <= end) {
    const key = current.toISOString().slice(0, 10)
    map.set(key, { date: key, revenue: 0, orders: 0, completed: 0, profit: 0 })
    current.setDate(current.getDate() + 1)
  }

  for (const order of orders) {
    const key = new Date(order.createdAt).toISOString().slice(0, 10)
    const entry = map.get(key) || { date: key, revenue: 0, orders: 0, completed: 0, profit: 0 }
    entry.orders += 1
    if (order.paymentStatus === 'Paid' || order.orderStatus === 'Delivered') {
      entry.revenue += order.totalAmount || 0
      let cogs = 0
      for (const item of order.items) {
        cogs += (item.costPrice ?? 0) * item.quantity
      }
      entry.profit += Math.max(0, (order.totalAmount || 0) - cogs)
    }
    if (order.orderStatus === 'Delivered') {
      entry.completed += 1
    }
    map.set(key, entry)
  }

  const timeseries = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date))

  const statusCounts: Record<string, number> = {
    Pending: 0,
    Confirmed: 0,
    Processing: 0,
    Shipped: 0,
    Delivered: 0,
    Cancelled: 0,
    Returned: 0,
  }
  for (const order of orders) {
    const st = order.orderStatus || 'Pending'
    statusCounts[st] = (statusCounts[st] || 0) + 1
  }

  return { timeseries, statusDistribution: statusCounts }
}

export async function getTrafficTimeseries(window: DateWindow) {
  const { start, end } = window

  const events = await AnalyticsEvent.aggregate([
    { $match: { occurredAt: { $gte: start, $lte: end } } },
    {
      $group: {
        _id: {
          date: { $dateToString: { format: '%Y-%m-%d', date: '$occurredAt' } },
          eventType: '$eventType',
        },
        count: { $sum: 1 },
      },
    },
  ])

  const map = new Map<string, { date: string; pageViews: number; productViews: number; cartAdds: number; checkouts: number; purchases: number }>()

  const current = new Date(start)
  while (current <= end) {
    const key = current.toISOString().slice(0, 10)
    map.set(key, { date: key, pageViews: 0, productViews: 0, cartAdds: 0, checkouts: 0, purchases: 0 })
    current.setDate(current.getDate() + 1)
  }

  for (const row of events) {
    const key = row._id.date
    const entry = map.get(key) || { date: key, pageViews: 0, productViews: 0, cartAdds: 0, checkouts: 0, purchases: 0 }
    if (row._id.eventType === 'page_view') entry.pageViews += row.count
    if (row._id.eventType === 'product_view') entry.productViews += row.count
    if (row._id.eventType === 'add_to_cart') entry.cartAdds += row.count
    if (row._id.eventType === 'checkout_start') entry.checkouts += row.count
    if (row._id.eventType === 'purchase') entry.purchases += row.count
    map.set(key, entry)
  }

  const sources = await AnalyticsEvent.aggregate([
    { $match: { occurredAt: { $gte: start, $lte: end }, source: { $exists: true, $ne: null } } },
    { $group: { _id: '$source', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 6 },
  ])

  return {
    timeseries: Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date)),
    sources: sources.map((s) => ({ source: s._id || 'direct', count: s.count })),
  }
}


export async function getTopSellingProducts(window: DateWindow, limit = 10) {
  const { start, end } = window

  const rows = await Order.aggregate([
    {
      $match: {
        createdAt: { $gte: start, $lte: end },
        orderStatus: { $nin: ['Cancelled', 'Returned'] },
      },
    },
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.product',
        productName: { $first: '$items.name' },
        productSlug: { $first: '$items.slug' },
        unitsSold: { $sum: '$items.quantity' },
        totalRevenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
        totalCost: { $sum: { $multiply: [{ $ifNull: ['$items.costPrice', 0] }, '$items.quantity'] } },
      },
    },
    { $sort: { unitsSold: -1 } },
    { $limit: limit },
  ])

  const productIds = rows.map((r) => r._id).filter(Boolean)
  const currentProducts = await Product.find({ _id: { $in: productIds } }).select('images stock price lowStockThreshold').lean()
  const prodMap = new Map(currentProducts.map((p) => [p._id.toString(), p]))

  return rows.map((r, index) => {
    const current = prodMap.get(r._id?.toString() ?? '')
    const profit = Math.max(0, r.totalRevenue - r.totalCost)
    return {
      rank: index + 1,
      productId: r._id,
      name: r.productName,
      slug: r.productSlug,
      image: current?.images?.[0] || '/product-placeholder.svg',
      unitsSold: r.unitsSold,
      totalRevenue: r.totalRevenue,
      grossProfit: profit,
      stock: current?.stock ?? 0,
      isLowStock: (current?.stock ?? 0) <= (current?.lowStockThreshold ?? 5),
    }
  })
}

export async function getRevenueByCategory(window: DateWindow) {
  const { start, end } = window

  const rows = await Order.aggregate([
    {
      $match: {
        createdAt: { $gte: start, $lte: end },
        orderStatus: { $nin: ['Cancelled', 'Returned'] },
      },
    },
    { $unwind: '$items' },
    {
      $lookup: {
        from: 'products',
        localField: 'items.product',
        foreignField: '_id',
        as: 'productDoc',
      },
    },
    { $unwind: { path: '$productDoc', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'categories',
        localField: 'productDoc.category',
        foreignField: '_id',
        as: 'categoryDoc',
      },
    },
    { $unwind: { path: '$categoryDoc', preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: { $ifNull: ['$categoryDoc.name', 'Uncategorized'] },
        revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
        unitsSold: { $sum: '$items.quantity' },
      },
    },
    { $sort: { revenue: -1 } },
  ])

  return rows.map((r) => ({
    category: r._id,
    revenue: r.revenue,
    unitsSold: r.unitsSold,
  }))
}

export async function getRecentActivity() {
  const [recentOrders, recentProducts, lowStockProducts, recentUsers] = await Promise.all([
    Order.find().sort({ createdAt: -1 }).limit(5).select('orderNumber totalAmount orderStatus paymentStatus createdAt shippingAddress').lean(),
    Product.find().sort({ createdAt: -1 }).limit(5).select('name slug price stock images createdAt').lean(),
    Product.find({
      isActive: true,
      $expr: { $lte: ['$stock', '$lowStockThreshold'] },
    }).sort({ stock: 1 }).limit(6).select('name slug sku stock lowStockThreshold').lean(),
    User.find().sort({ createdAt: -1 }).limit(5).select('name email role accountStatus createdAt').lean(),
  ])

  return {
    recentOrders,
    recentProducts,
    lowStockAlerts: lowStockProducts,
    recentUsers,
  }
}

