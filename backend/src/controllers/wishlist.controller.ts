import type { RequestHandler } from 'express'
import { Types } from 'mongoose'
import { Wishlist } from '../models/Wishlist.js'
import { Product } from '../models/Product.js'
import { AppError } from '../middleware/error.middleware.js'

function getUserId(request: Parameters<RequestHandler>[0]) {
  if (!request.user) throw new AppError(401, 'Authentication required')
  return request.user._id
}

export const getWishlist: RequestHandler = async (request, response, next) => {
  try {
    const wishlist = await Wishlist.findOne({ user: getUserId(request) }).populate('products', 'name slug images price originalPrice stock averageRating reviewCount').lean()
    response.json({ success: true, data: { products: wishlist?.products ?? [] } })
  } catch (error) { next(error) }
}

export const addWishlistItem: RequestHandler = async (request, response, next) => {
  try {
    const user = getUserId(request)
    const productId = request.body.productId as string
    const lookup = Types.ObjectId.isValid(productId) ? { _id: productId } : { slug: productId }
    const product = await Product.exists({ ...lookup, isActive: true })
    if (!product) throw new AppError(404, 'Product not found')
    const productRecord = await Product.findOne({ ...lookup, isActive: true }).select('_id')
    const wishlist = await Wishlist.findOneAndUpdate({ user }, { $addToSet: { products: productRecord!._id }, $setOnInsert: { user } }, { upsert: true, new: true }).populate('products', 'name slug images price originalPrice stock averageRating reviewCount')
    response.status(201).json({ success: true, message: 'Item added to wishlist', data: { products: wishlist.products } })
  } catch (error) { next(error) }
}

export const removeWishlistItem: RequestHandler = async (request, response, next) => {
  try {
    const user = getUserId(request)
    const wishlist = await Wishlist.findOneAndUpdate({ user }, { $pull: { products: request.params.productId } }, { new: true }).populate('products', 'name slug images price originalPrice stock averageRating reviewCount')
    response.json({ success: true, message: 'Item removed from wishlist', data: { products: wishlist?.products ?? [] } })
  } catch (error) { next(error) }
}
