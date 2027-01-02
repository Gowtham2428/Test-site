import type { RequestHandler } from 'express'
import { Types } from 'mongoose'
import { Order } from '../models/Order.js'
import { Product } from '../models/Product.js'
import { Review } from '../models/Review.js'
import { AppError } from '../middleware/error.middleware.js'
import { recordAudit } from '../services/audit.service.js'

function getUserId(request: Parameters<RequestHandler>[0]) { if (!request.user) throw new AppError(401, 'Authentication required'); return request.user._id }

/** Recompute a product's averageRating and reviewCount from its approved reviews. */
export async function syncProductRating(productId: Types.ObjectId | string): Promise<void> {
  const stats = await Review.aggregate([
    { $match: { product: new Types.ObjectId(String(productId)), isApproved: true } },
    { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ])
  const agg = stats[0]
  const averageRating = agg ? Math.round(agg.avg * 10) / 10 : 0
  const reviewCount = agg ? agg.count : 0
  await Product.updateOne({ _id: productId }, { $set: { averageRating, reviewCount } })
}

export const listProductReviews: RequestHandler = async (request, response, next) => {
  try {
    const productId = request.params.productId
    if (typeof productId !== 'string' || !Types.ObjectId.isValid(productId)) throw new AppError(400, 'Invalid product id')
    const reviews = await Review.find({ product: productId, isApproved: true }).populate('user', 'name').sort({ createdAt: -1 }).lean()
    response.json({ success: true, data: reviews })
  } catch (error) { next(error) }
}

export const createProductReview: RequestHandler = async (request, response, next) => {
  try {
    const user = getUserId(request)
    const productId = request.params.productId
    if (typeof productId !== 'string' || !Types.ObjectId.isValid(productId)) throw new AppError(400, 'Invalid product id')
    const product = await Product.exists({ _id: productId, isActive: true })
    if (!product) throw new AppError(404, 'Product not found')
    const verifiedPurchase = Boolean(await Order.exists({
      user, 'items.product': productId, orderStatus: { $nin: ['Cancelled', 'Returned'] },
      $or: [
        { paymentStatus: 'Paid' },
        { paymentMethod: 'cod', orderStatus: 'Delivered', paymentStatus: 'Pending' },
      ],
    }))
    if (!verifiedPurchase) throw new AppError(403, 'Only customers who purchased this product can review it')
    try {
      const review = await Review.create({ user, product: productId, ...request.body, verifiedPurchase, isApproved: false })
      response.status(201).json({ success: true, message: 'Review submitted for approval', data: review })
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw new AppError(409, 'You have already reviewed this product')
      throw error
    }
  } catch (error) { next(error) }
}

export const listPendingReviews: RequestHandler = async (_request, response, next) => {
  try {
    response.json({ success: true, data: await Review.find({ isApproved: false }).populate('user', 'name email').populate('product', 'name slug').sort({ createdAt: 1 }).lean() })
  } catch (error) { next(error) }
}

/** List all reviews (pending and published) with optional status filter, newest first. */
export const listAdminReviews: RequestHandler = async (request, response, next) => {
  try {
    const status = String(request.query.status || 'all')
    const filter: Record<string, unknown> = {}
    if (status === 'pending') filter.isApproved = false
    else if (status === 'published') filter.isApproved = true

    const reviews = await Review.find(filter)
      .populate('user', 'name email')
      .populate('product', 'name slug images')
      .sort({ createdAt: -1 })
      .lean()

    const pendingCount = await Review.countDocuments({ isApproved: false })
    const publishedCount = await Review.countDocuments({ isApproved: true })
    response.json({ success: true, data: reviews, counts: { pending: pendingCount, published: publishedCount, total: pendingCount + publishedCount } })
  } catch (error) { next(error) }
}

/** Approve, reject (hide) or re-publish a review. */
export const moderateReview: RequestHandler = async (request, response, next) => {
  try {
    const review = await Review.findByIdAndUpdate(request.params.reviewId, { isApproved: request.body.isApproved }, { new: true, runValidators: true }).lean()
    if (!review) throw new AppError(404, 'Review not found')
    await syncProductRating(review.product)
    void recordAudit(request.user, {
      action: 'review.moderate',
      entityType: 'Review',
      entityId: review._id.toString(),
      summary: `${request.body.isApproved ? 'Published' : 'Hidden'} review for product ${String(review.product)}`,
      metadata: { isApproved: request.body.isApproved, rating: review.rating },
    }, request.ip)
    response.json({ success: true, message: request.body.isApproved ? 'Review published' : 'Review hidden from storefront', data: review })
  } catch (error) { next(error) }
}

/** Permanently delete a review and refresh the product aggregate. */
export const deleteReview: RequestHandler = async (request, response, next) => {
  try {
    const review = await Review.findByIdAndDelete(request.params.reviewId).lean()
    if (!review) throw new AppError(404, 'Review not found')
    await syncProductRating(review.product)
    void recordAudit(request.user, {
      action: 'review.moderate',
      entityType: 'Review',
      entityId: review._id.toString(),
      summary: `Deleted review for product ${String(review.product)}`,
      metadata: { deleted: true, rating: review.rating },
    }, request.ip)
    response.json({ success: true, message: 'Review deleted' })
  } catch (error) { next(error) }
}
