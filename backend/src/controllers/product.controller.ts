import type { RequestHandler } from 'express'
import { Types, type SortOrder } from 'mongoose'
import { Category } from '../models/Category.js'
import { Product } from '../models/Product.js'
import { AppError } from '../middleware/error.middleware.js'
import { productQuerySchema } from '../validators/product.validators.js'

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

async function buildFilter(requestQuery: Record<string, unknown>) {
  const query = productQuerySchema.parse(requestQuery)
  const filter: Record<string, unknown> = { isActive: true }
  if (query.search) filter.$or = [{ name: { $regex: escapeRegex(query.search), $options: 'i' } }, { tags: { $regex: escapeRegex(query.search), $options: 'i' } }]
  if (query.productType) filter.productType = query.productType
  if (query.minPrice !== undefined || query.maxPrice !== undefined) filter.price = { ...(query.minPrice !== undefined ? { $gte: query.minPrice } : {}), ...(query.maxPrice !== undefined ? { $lte: query.maxPrice } : {}) }
  if (query.minRating !== undefined) filter.averageRating = { $gte: query.minRating }
  if (query.inStock === 'true') filter.stock = { $gt: 0 }
  if (query.inStock === 'false') filter.stock = { $eq: 0 }
  for (const key of ['category', 'subcategory'] as const) {
    const value = query[key]
    if (!value) continue
    const category = Types.ObjectId.isValid(value) ? { _id: value } : { slug: value.toLowerCase() }
    const categoryRecord = await Category.findOne({ ...category, isActive: true }).select('_id').lean()
    filter[key] = categoryRecord?._id ?? null
  }
  return { query, filter }
}

function sortFor(value: string): Record<string, SortOrder> {
  if (value === 'price-low') return { price: 1 }
  if (value === 'price-high') return { price: -1 }
  if (value === 'rating') return { averageRating: -1, reviewCount: -1 }
  if (value === 'newest') return { createdAt: -1 }
  return { isFeatured: -1, createdAt: -1 }
}

export const listProducts: RequestHandler = async (request, response, next) => {
  try {
    const { query, filter } = await buildFilter(request.query as Record<string, unknown>)
    const total = await Product.countDocuments(filter)
    const products = await Product.find(filter).populate('category', 'name slug').sort(sortFor(query.sort)).skip((query.page - 1) * query.limit).limit(query.limit).lean()
    response.json({ success: true, message: 'Products retrieved successfully', data: products, pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } })
  } catch (error) { next(error) }
}

export const getProduct: RequestHandler = async (request, response, next) => {
  try {
    const product = await Product.findOne({ slug: request.params.slug, isActive: true }).populate('category', 'name slug').lean()
    if (!product) throw new AppError(404, 'Product not found')
    response.json({ success: true, data: product })
  } catch (error) { next(error) }
}

async function listByFlag(flag: 'isFeatured' | 'isBestSeller' | 'isNew', request: Parameters<RequestHandler>[0], response: Parameters<RequestHandler>[1], next: Parameters<RequestHandler>[2]) {
  try {
    const { query, filter } = await buildFilter(request.query as Record<string, unknown>)
    filter[flag] = true
    const total = await Product.countDocuments(filter)
    const products = await Product.find(filter).populate('category', 'name slug').sort(sortFor(query.sort)).skip((query.page - 1) * query.limit).limit(query.limit).lean()
    response.json({ success: true, message: 'Products retrieved successfully', data: products, pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } })
  } catch (error) { next(error) }
}

export const featuredProducts: RequestHandler = (request, response, next) => listByFlag('isFeatured', request, response, next)
export const bestsellerProducts: RequestHandler = (request, response, next) => listByFlag('isBestSeller', request, response, next)
export const newProducts: RequestHandler = (request, response, next) => listByFlag('isNew', request, response, next)
