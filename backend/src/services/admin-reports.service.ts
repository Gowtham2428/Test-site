import { Order } from '../models/Order.js'
import { Product } from '../models/Product.js'
import { User } from '../models/User.js'
import { type DateWindow } from './admin-dashboard.service.js'

function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '""'
  const str = String(val).replace(/"/g, '""')
  return `"${str}"`
}

function toCsvRow(cells: unknown[]): string {
  return cells.map(escapeCsvCell).join(',') + '\r\n'
}

export async function generateSalesCsv(window: DateWindow): Promise<string> {
  const { start, end } = window
  const orders = await Order.find({ createdAt: { $gte: start, $lte: end } }).sort({ createdAt: -1 }).lean()

  let csv = toCsvRow(['Order Number', 'Date', 'Customer Name', 'Items Count', 'Subtotal (INR)', 'Discount (INR)', 'Shipping (INR)', 'Total (INR)', 'Payment Method', 'Payment Status', 'Order Status'])
  for (const o of orders) {
    const itemCount = o.items.reduce((s, i) => s + i.quantity, 0)
    csv += toCsvRow([
      o.orderNumber,
      new Date(o.createdAt).toISOString().slice(0, 10),
      o.shippingAddress?.name || 'Customer',
      itemCount,
      o.subtotal,
      o.discount,
      o.shippingCharge,
      o.totalAmount,
      o.paymentMethod,
      o.paymentStatus,
      o.orderStatus,
    ])
  }
  return csv
}

export async function generateOrdersCsv(window: DateWindow): Promise<string> {
  const { start, end } = window
  const orders = await Order.find({ createdAt: { $gte: start, $lte: end } }).populate('user', 'name email').sort({ createdAt: -1 }).lean()

  let csv = toCsvRow(['Order ID', 'Order Number', 'Created At', 'Customer Email', 'Customer Phone', 'City', 'State', 'Status', 'Payment', 'Total Amount', 'Items Summary'])
  for (const o of orders) {
    const user = o.user as { name?: string; email?: string } | null
    const itemsSummary = o.items.map((i) => `${i.name} (x${i.quantity})`).join('; ')
    csv += toCsvRow([
      o._id.toString(),
      o.orderNumber,
      new Date(o.createdAt).toISOString(),
      user?.email || '',
      o.shippingAddress?.city || '',
      o.shippingAddress?.state || '',
      o.orderStatus,
      o.paymentStatus,
      o.totalAmount,
      itemsSummary,
    ])
  }
  return csv
}

export async function generateProductsCsv(): Promise<string> {
  const products = await Product.find().populate('category', 'name').sort({ name: 1 }).lean()

  let csv = toCsvRow(['SKU', 'Name', 'Category', 'Product Type', 'Selling Price (INR)', 'Original Price (INR)', 'Cost Price (INR)', 'Stock', 'Low Stock Threshold', 'Status', 'Featured', 'Bestseller'])
  for (const p of products) {
    const cat = p.category as { name?: string } | null
    csv += toCsvRow([
      p.sku,
      p.name,
      cat?.name || 'Uncategorized',
      p.productType,
      p.price,
      p.originalPrice || p.price,
      p.costPrice || 0,
      p.stock,
      p.lowStockThreshold || 5,
      p.isActive ? 'Active' : 'Inactive',
      p.isFeatured ? 'Yes' : 'No',
      p.isBestSeller ? 'Yes' : 'No',
    ])
  }
  return csv
}

export async function generateInventoryCsv(): Promise<string> {
  const products = await Product.find().select('name sku stock lowStockThreshold costPrice price productType isActive').lean()

  let csv = toCsvRow(['SKU', 'Product Name', 'Type', 'Current Stock', 'Threshold', 'Stock Status', 'Cost Price (INR)', 'Selling Price (INR)', 'Stock Valuation at Cost (INR)', 'Stock Valuation at Retail (INR)'])
  for (const p of products) {
    const status = p.stock === 0 ? 'Out of Stock' : p.stock <= (p.lowStockThreshold || 5) ? 'Low Stock' : 'In Stock'
    const valCost = (p.costPrice || 0) * p.stock
    const valRetail = p.price * p.stock
    csv += toCsvRow([
      p.sku,
      p.name,
      p.productType,
      p.stock,
      p.lowStockThreshold || 5,
      status,
      p.costPrice || 0,
      p.price,
      valCost,
      valRetail,
    ])
  }
  return csv
}

export async function generateCustomersCsv(): Promise<string> {
  const users = await User.find({ role: 'customer' }).select('name email phone accountStatus createdAt').sort({ createdAt: -1 }).lean()

  const userIds = users.map((u) => u._id)
  const orders = await Order.aggregate([
    { $match: { user: { $in: userIds }, orderStatus: { $ne: 'Cancelled' } } },
    {
      $group: {
        _id: '$user',
        orderCount: { $sum: 1 },
        totalSpent: { $sum: '$totalAmount' },
        lastOrderDate: { $max: '$createdAt' },
      },
    },
  ])

  const statsMap = new Map(orders.map((o) => [o._id.toString(), o]))

  let csv = toCsvRow(['Customer Name', 'Email', 'Phone', 'Registration Date', 'Account Status', 'Total Orders', 'Total Spent (INR)', 'Last Order Date'])
  for (const u of users) {
    const stats = statsMap.get(u._id.toString())
    csv += toCsvRow([
      u.name,
      u.email,
      u.phone || '',
      new Date(u.createdAt).toISOString().slice(0, 10),
      u.accountStatus,
      stats?.orderCount || 0,
      stats?.totalSpent || 0,
      stats?.lastOrderDate ? new Date(stats.lastOrderDate).toISOString().slice(0, 10) : 'Never',
    ])
  }
  return csv
}

export async function generateProfitCsv(window: DateWindow): Promise<string> {
  const { start, end } = window
  const orders = await Order.find({
    createdAt: { $gte: start, $lte: end },
    orderStatus: { $nin: ['Cancelled', 'Returned'] },
    paymentStatus: 'Paid',
  }).lean()

  let csv = toCsvRow(['Order Number', 'Date', 'Net Revenue (INR)', 'COGS (INR)', 'Gross Profit (INR)', 'Gross Margin %'])
  for (const o of orders) {
    let cogs = 0
    for (const item of o.items) {
      cogs += (item.costPrice ?? 0) * item.quantity
    }
    const profit = Math.max(0, o.totalAmount - cogs)
    const margin = o.totalAmount > 0 ? Math.round((profit / o.totalAmount) * 100) : 0
    csv += toCsvRow([
      o.orderNumber,
      new Date(o.createdAt).toISOString().slice(0, 10),
      o.totalAmount,
      cogs,
      profit,
      `${margin}%`,
    ])
  }
  return csv
}
