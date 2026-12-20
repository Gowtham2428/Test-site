import type { RequestHandler } from 'express'
import crypto from 'node:crypto'
import { getRazorpay } from '../config/razorpay.js'
import { env } from '../config/env.js'
import { Order } from '../models/Order.js'
import { PaymentEvent } from '../models/PaymentEvent.js'
import { AppError } from '../middleware/error.middleware.js'

function userId(request: Parameters<RequestHandler>[0]) {
  if (!request.user) throw new AppError(401, 'Authentication required')
  return request.user._id
}

export const createPaymentOrder: RequestHandler = async (request, response, next) => {
  try {
    const order = await Order.findOne({ _id: request.body.orderId, user: userId(request) })
    if (!order) throw new AppError(404, 'Order not found')
    if (order.paymentMethod !== 'razorpay' || order.paymentStatus !== 'Pending') throw new AppError(409, 'Order is not available for payment')
    const razorpayOrder = await getRazorpay().orders.create({ amount: Math.round(order.totalAmount * 100), currency: 'INR', receipt: order.orderNumber, notes: { orderId: order._id.toString() } })
    order.paymentOrderId = razorpayOrder.id
    await order.save()
    response.json({ success: true, message: 'Payment order created', data: { orderId: razorpayOrder.id, amount: razorpayOrder.amount, currency: razorpayOrder.currency, keyId: env.RAZORPAY_KEY_ID } })
  } catch (error) { next(error) }
}

export const verifyPayment: RequestHandler = async (request, response, next) => {
  try {
    const order = await Order.findOne({ _id: request.body.orderId, user: userId(request) })
    if (!order) throw new AppError(404, 'Order not found')
    if (!order.paymentOrderId || order.paymentOrderId !== request.body.razorpayOrderId) throw new AppError(400, 'Payment order does not match')
    const expected = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET ?? '').update(`${request.body.razorpayOrderId}|${request.body.razorpayPaymentId}`).digest('hex')
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(request.body.razorpaySignature))) throw new AppError(400, 'Invalid payment signature')
    if (order.paymentStatus !== 'Paid') {
      order.paymentStatus = 'Paid'
      order.orderStatus = 'Confirmed'
      order.paymentReference = request.body.razorpayPaymentId
      await order.save()
    }
    response.json({ success: true, message: 'Payment verified successfully', data: { order } })
  } catch (error) { next(error) }
}

export const paymentWebhook: RequestHandler = async (request, response, next) => {
  try {
    if (!env.RAZORPAY_WEBHOOK_SECRET) throw new AppError(503, 'Razorpay webhook is not configured')
    const signature = request.header('x-razorpay-signature')
    const rawBody = request.rawBody
    if (!signature || !rawBody) throw new AppError(400, 'Invalid webhook payload')
    const expected = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest('hex')
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) throw new AppError(400, 'Invalid webhook signature')
    const event = request.body as { id?: string; event?: string; payload?: { payment?: { entity?: { order_id?: string; id?: string } } } }
    const eventId = request.header('x-razorpay-event-id') ?? event.id
    if (!eventId || !event.event) throw new AppError(400, 'Webhook event is missing an id or type')
    try { await PaymentEvent.create({ eventId, eventType: event.event }) } catch (error: unknown) { if ((error as { code?: number }).code === 11000) { response.json({ success: true, message: 'Webhook already processed' }); return } throw error }
    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      const razorpayOrderId = event.payload?.payment?.entity?.order_id
      if (razorpayOrderId) await Order.findOneAndUpdate({ paymentOrderId: razorpayOrderId, paymentStatus: 'Pending' }, { paymentStatus: 'Paid', orderStatus: 'Confirmed', paymentReference: event.payload?.payment?.entity?.id })
    }
    response.json({ success: true, message: 'Webhook processed' })
  } catch (error) { next(error) }
}
