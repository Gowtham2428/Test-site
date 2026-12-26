import type { RequestHandler } from 'express'
import mongoose from 'mongoose'
import { Cart } from '../models/Cart.js'
import { Order, type OrderStatus } from '../models/Order.js'
import { Product } from '../models/Product.js'
import { Coupon } from '../models/Coupon.js'
import { StockMovement } from '../models/StockMovement.js'
import { AppError } from '../middleware/error.middleware.js'
import { sendOrderConfirmation } from '../services/email.service.js'
import { recordAudit } from '../services/audit.service.js'
import { getStoreSettings } from '../services/settings.service.js'

function getUserId(request: Parameters<RequestHandler>[0]) {
  if (!request.user) throw new AppError(401, 'Authentication required')
  return request.user._id
}

function orderNumber() {
  return `MN-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
}

export const createOrder: RequestHandler = async (request, response, next) => {
  const session = await mongoose.startSession()
  try {
    const user = getUserId(request)
    let createdOrder: { orderNumber: string; totalAmount: number } | undefined
    await session.withTransaction(async () => {
      const cart = await Cart.findOne({ user }).session(session).lean()
      if (!cart || cart.items.length === 0) throw new AppError(400, 'Your cart is empty')
      const productIds = cart.items.map((item) => item.product)
      const products = await Product.find({ _id: { $in: productIds }, isActive: true }).session(session)
      const productMap = new Map(products.map((product) => [product._id.toString(), product]))
      const items = cart.items.map((cartItem) => {
        const product = productMap.get(cartItem.product.toString())
        if (!product) throw new AppError(409, 'One or more cart products are no longer available')
        const variant = cartItem.variant ? product.variants.find((item) => item.name === cartItem.variant) : undefined
        if (cartItem.variant && !variant) throw new AppError(409, `${product.name} quantity option is no longer available`)
        if (cartItem.quantity > (variant?.stock ?? product.stock)) throw new AppError(409, `${product.name} does not have enough stock`)
        return {
          product: product._id,
          name: product.name,
          slug: product.slug,
          variant: cartItem.variant,
          price: variant?.price ?? product.price,
          originalPrice: product.originalPrice,
          costPrice: product.costPrice ?? 0,
          quantity: cartItem.quantity,
          productSnapshotAtSale: { name: product.name, slug: product.slug, sku: product.sku, productType: product.productType, images: product.images },
        }
      })
      for (const item of items) {
        const product = productMap.get(item.product.toString())!
        const variant = item.variant ? product.variants.find((entry) => entry.name === item.variant) : undefined
        let updated
        if (variant) {
          if ((variant.stock ?? 0) < item.quantity) throw new AppError(409, 'Stock changed while placing the order; please try again')
          variant.stock = (variant.stock ?? 0) - item.quantity
          updated = await product.save({ session })
        } else {
          updated = await Product.findOneAndUpdate({ _id: item.product, stock: { $gte: item.quantity } }, { $inc: { stock: -item.quantity } }, { session, new: true })
        }
        if (!updated) throw new AppError(409, 'Stock changed while placing the order; please try again')
        await StockMovement.create([{ product: item.product, productName: item.name, sku: String(updated.sku ?? ''), movementType: 'sale', quantity: item.quantity, previousStock: updated.stock + item.quantity, newStock: updated.stock, reason: 'Order placed', performedByName: 'System' }], { session })
      }
      const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
      const shippingConfig = await getStoreSettings()
      const shippingCharge = subtotal >= shippingConfig.freeShippingThreshold ? 0 : shippingConfig.shippingFee
      const tax = 0
      let discount = 0
      const couponCode = String(request.body.couponCode || '').trim().toUpperCase()
      if (couponCode) {
        const coupon = await Coupon.findOne({ code: couponCode, isActive: true, startDate: { $lte: new Date() }, expiryDate: { $gte: new Date() } }).session(session)
        if (!coupon) throw new AppError(400, 'This coupon is invalid or expired')
        if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) throw new AppError(400, 'This coupon has reached its usage limit')
        if (subtotal < coupon.minimumOrderAmount) throw new AppError(400, `This coupon requires a minimum order of ₹${coupon.minimumOrderAmount}`)
        discount = coupon.discountType === 'percentage' ? subtotal * coupon.discountValue / 100 : coupon.discountValue
        if (coupon.maximumDiscount) discount = Math.min(discount, coupon.maximumDiscount)
        discount = Math.min(Math.max(0, discount), subtotal)
        const claimedCoupon = await Coupon.findOneAndUpdate({ _id: coupon._id, ...(coupon.usageLimit ? { usedCount: { $lt: coupon.usageLimit } } : {}) }, { $inc: { usedCount: 1 } }, { session, new: true })
        if (!claimedCoupon) throw new AppError(409, 'This coupon was just used up; please try another coupon')
      }
      const [order] = await Order.create([{ user, orderNumber: orderNumber(), items, shippingAddress: request.body.shippingAddress, billingAddress: request.body.billingAddress, subtotal, discount, shippingCharge, tax, totalAmount: Math.max(0, subtotal - discount + shippingCharge + tax), paymentMethod: request.body.paymentMethod, paymentStatus: 'Pending', orderStatus: 'Pending', couponCode: couponCode || undefined }], { session })
      await Cart.updateOne({ user }, { $set: { items: [] } }, { session })
      createdOrder = order
    })
    if (createdOrder && request.user?.email) void sendOrderConfirmation(request.user.email, createdOrder.orderNumber, createdOrder.totalAmount)
    response.status(201).json({ success: true, message: 'Order created successfully', data: { order: createdOrder } })
  } catch (error) { next(error) } finally { await session.endSession() }
}

export const listMyOrders: RequestHandler = async (request, response, next) => {
  try {
    const orders = await Order.find({ user: getUserId(request) }).sort({ createdAt: -1 }).lean()
    response.json({ success: true, data: orders })
  } catch (error) { next(error) }
}

export const getMyOrder: RequestHandler = async (request, response, next) => {
  try {
    const order = await Order.findOne({ _id: request.params.orderId, user: getUserId(request) }).lean()
    if (!order) throw new AppError(404, 'Order not found')
    response.json({ success: true, data: order })
  } catch (error) { next(error) }
}

export const cancelMyOrder: RequestHandler = async (request, response, next) => {
  const session = await mongoose.startSession()
  try {
    const user = getUserId(request)
    let cancelled
    await session.withTransaction(async () => {
      const order = await Order.findOne({ _id: request.params.orderId, user }).session(session)
      if (!order) throw new AppError(404, 'Order not found')
      if (!['Pending', 'Confirmed'].includes(order.orderStatus)) throw new AppError(409, 'This order can no longer be cancelled')
      for (const item of order.items) {
        const product = await Product.findById(item.product).session(session)
        if (!product) continue
        const variant = item.variant ? product.variants.find((entry) => entry.name === item.variant) : undefined
        const updated = variant ? (variant.stock = (variant.stock ?? 0) + item.quantity, await product.save({ session })) : await Product.findOneAndUpdate({ _id: item.product }, { $inc: { stock: item.quantity } }, { session, new: true })
        const newStock = updated?.stock ?? 0
        await StockMovement.create([{ product: item.product, productName: item.name, sku: String(updated?.sku ?? ''), movementType: 'cancellation', quantity: item.quantity, previousStock: Math.max(0, newStock - item.quantity), newStock, reason: `Order ${order.orderNumber} cancelled`, orderId: order._id, performedBy: order.user, performedByName: 'Customer' }], { session })
      }
      order.orderStatus = 'Cancelled'
      order.cancellationDetails = { reason: request.body.reason, cancelledAt: new Date() }
      cancelled = await order.save({ session })
      if (order.paymentStatus === 'Paid') order.paymentStatus = 'Refunded'
    })
    response.json({ success: true, message: 'Order cancelled', data: { order: cancelled } })
  } catch (error) { next(error) } finally { await session.endSession() }
}

export const listAdminOrders: RequestHandler = async (request, response, next) => {
  try {
    const { status, paymentStatus, search, page, limit } = request.query as Record<string, string | undefined>
    const filter: Record<string, unknown> = {}
    if (status) filter.orderStatus = status
    if (paymentStatus) filter.paymentStatus = paymentStatus
    if (search) filter.orderNumber = new RegExp(escapeRegExp(search), 'i')
    const perPage = Math.min(100, Math.max(1, Number(limit) || 20))
    const currentPage = Math.max(1, Number(page) || 1)
    const [orders, total] = await Promise.all([
      Order.find(filter).populate('user', 'name email phone').skip((currentPage - 1) * perPage).limit(perPage).sort({ createdAt: -1 }).lean(),
      Order.countDocuments(filter),
    ])
    response.json({ success: true, data: orders, pagination: { page: currentPage, limit: perPage, total, totalPages: Math.ceil(total / perPage) || 1 } })
  } catch (error) { next(error) }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export const getAdminOrder: RequestHandler = async (request, response, next) => {
  try {
    const order = await Order.findById(request.params.orderId).populate('user', 'name email phone addresses').lean()
    if (!order) throw new AppError(404, 'Order not found')
    response.json({ success: true, data: order })
  } catch (error) { next(error) }
}

export const updateAdminOrder: RequestHandler = async (request, response, next) => {
  try {
    const { status, trackingNumber } = request.body

    const validTransitions: Record<OrderStatus, OrderStatus[]> = {
      Pending: ['Confirmed', 'Cancelled'],
      Confirmed: ['Processing', 'Cancelled'],
      Processing: ['Shipped', 'Cancelled'],
      Shipped: ['Delivered'],
      Delivered: ['Returned'],
      Returned: [],
      Cancelled: [],
    }

    const current = await Order.findById(request.params.orderId).lean()
    if (!current) throw new AppError(404, 'Order not found')

    const fromStatus = current.orderStatus
    const toStatus = status as OrderStatus

    if (!validTransitions[fromStatus]?.includes(toStatus)) {
      throw new AppError(400, `Invalid status transition: ${fromStatus} -> ${toStatus}`)
    }

    const update: Record<string, unknown> = { orderStatus: toStatus }
    if (trackingNumber) update.trackingNumber = trackingNumber
    if (toStatus === 'Cancelled') update.cancellationDetails = { reason: 'Cancelled by admin', cancelledAt: new Date() }

    if (toStatus === 'Cancelled') {
      for (const item of current.items) {
        const product = await Product.findById(item.product)
        const variant = product && item.variant ? product.variants.find((entry) => entry.name === item.variant) : undefined
        const updated = variant && product ? (variant.stock = (variant.stock ?? 0) + item.quantity, await product.save()) : await Product.findOneAndUpdate({ _id: item.product }, { $inc: { stock: item.quantity } }, { new: true })
        await StockMovement.create({
          product: item.product,
          productName: item.name,
          sku: String(item.productSnapshotAtSale?.sku ?? ''),
          movementType: 'cancellation',
          quantity: item.quantity,
          previousStock: Math.max(0, (updated?.stock ?? 0) - item.quantity),
          newStock: updated?.stock ?? 0,
          reason: `Order ${current.orderNumber} cancelled by admin`,
          orderId: current._id,
          performedBy: request.user?._id,
          performedByName: request.user?.name || 'Admin',
        })
      }
      update.paymentStatus = current.paymentStatus === 'Paid' ? 'Refunded' : current.paymentStatus
    }

    const order = await Order.findByIdAndUpdate(request.params.orderId, update, { new: true, runValidators: true }).lean()

    void recordAudit(request.user, {
      action: 'order.status',
      entityType: 'Order',
      entityId: order?._id?.toString() ?? String(request.params.orderId),
      summary: `Changed order ${current.orderNumber} from ${fromStatus} to ${toStatus}`,
      metadata: { fromStatus, toStatus, trackingNumber },
    }, request.ip)

    response.json({ success: true, message: 'Order status updated', data: order })
  } catch (error) {
    next(error)
  }
}

/**
 * Refund a paid order. Only orders whose payment was captured and that reached a
 * post-delivery state can be refunded; restocking happens through inventory adjustments.
 */
export const refundAdminOrder: RequestHandler = async (request, response, next) => {
  try {
    const order = await Order.findById(request.params.orderId).lean()
    if (!order) throw new AppError(404, 'Order not found')
    if (order.paymentStatus === 'Refunded') throw new AppError(409, 'This order has already been refunded')
    if (order.paymentStatus !== 'Paid') throw new AppError(409, 'Only paid orders can be refunded')
    if (!['Delivered', 'Returned'].includes(order.orderStatus)) {
      throw new AppError(409, 'Refunds are only supported for Delivered or Returned orders. Use Cancel instead for earlier statuses.')
    }

    const update: Record<string, unknown> = { paymentStatus: 'Refunded' }
    if (request.body.reason) {
      update.refundDetails = { reason: String(request.body.reason), refundedAt: new Date(), referrer: request.user?.name || 'Admin' }
    }
    const updated = await Order.findByIdAndUpdate(request.params.orderId, update, { new: true, runValidators: true }).lean()

    void recordAudit(request.user, {
      action: 'order.refund',
      entityType: 'Order',
      entityId: String(order._id),
      summary: `Refunded order ${order.orderNumber} (₹${order.totalAmount})`,
      metadata: { orderNumber: order.orderNumber, totalAmount: order.totalAmount, reason: request.body.reason },
    }, request.ip)

    response.json({ success: true, message: 'Refund recorded for the order', data: updated })
  } catch (error) {
    next(error)
  }
}

