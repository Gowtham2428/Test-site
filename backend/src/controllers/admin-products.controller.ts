import type { RequestHandler } from 'express'
import { Category } from '../models/Category.js'
import { Coupon } from '../models/Coupon.js'
import { Product } from '../models/Product.js'
import { Order } from '../models/Order.js'
import { StockMovement } from '../models/StockMovement.js'
import { AppError } from '../middleware/error.middleware.js'
import { uploadImage } from '../services/media.service.js'
import { recordAudit } from '../services/audit.service.js'

/** Turn Mongo duplicate-key errors into clear, safe messages for the admin UI. */
function rethrowProductError(error: unknown): never {
  const dupKey = (error as { code?: number; keyPattern?: Record<string, unknown> })?.keyPattern
  if ((error as { code?: number })?.code === 11000 && dupKey) {
    if ('sku' in dupKey) throw new AppError(409, 'A product with this SKU already exists. Choose a different SKU.')
    if ('slug' in dupKey) throw new AppError(409, 'A product with this URL slug already exists. Choose a different slug.')
    throw new AppError(409, 'A product with these unique details already exists.')
  }
  if (error instanceof AppError) throw error
  if ((error as { name?: string })?.name === 'ValidationError') {
    throw new AppError(400, (error as Error).message)
  }
  throw error
}

export const listAdminCategories: RequestHandler = async (_request, response, next) => {
  try {
    response.json({ success: true, data: await Category.find().sort({ displayOrder: 1, name: 1 }).lean() })
  } catch (error) {
    next(error)
  }
}

export const createAdminCategory: RequestHandler = async (request, response, next) => {
  try {
    const category = await Category.create(request.body)
    void recordAudit(request.user, {
      action: 'category.create',
      entityType: 'Category',
      entityId: String(category._id),
      summary: `Created category "${category.name}"`,
    }, request.ip)
    response.status(201).json({ success: true, message: 'Category created', data: category })
  } catch (error) {
    next(error)
  }
}

export const updateAdminCategory: RequestHandler = async (request, response, next) => {
  try {
    const category = await Category.findByIdAndUpdate(request.params.categoryId, request.body, { new: true, runValidators: true }).lean()
    if (!category) throw new AppError(404, 'Category not found')
    void recordAudit(request.user, {
      action: 'category.update',
      entityType: 'Category',
      entityId: String(category._id),
      summary: `Updated category "${category.name}"`,
    }, request.ip)
    response.json({ success: true, message: 'Category updated', data: category })
  } catch (error) {
    next(error)
  }
}

export const deleteAdminCategory: RequestHandler = async (request, response, next) => {
  try {
    const category = await Category.findByIdAndUpdate(request.params.categoryId, { isActive: false }, { new: true }).lean()
    if (!category) throw new AppError(404, 'Category not found')
    void recordAudit(request.user, {
      action: 'category.delete',
      entityType: 'Category',
      entityId: String(category._id),
      summary: `Deactivated category "${category.name}"`,
    }, request.ip)
    response.json({ success: true, message: 'Category deactivated', data: category })
  } catch (error) {
    next(error)
  }
}

export const listAdminCoupons: RequestHandler = async (_request, response, next) => {
  try {
    response.json({ success: true, data: await Coupon.find().sort({ createdAt: -1 }).lean() })
  } catch (error) {
    next(error)
  }
}

export const createAdminCoupon: RequestHandler = async (request, response, next) => {
  try {
    const coupon = await Coupon.create({ ...request.body, code: request.body.code.toUpperCase() })
    void recordAudit(request.user, {
      action: 'coupon.create',
      entityType: 'Coupon',
      entityId: String(coupon._id),
      summary: `Created coupon code ${coupon.code}`,
    }, request.ip)
    response.status(201).json({ success: true, message: 'Coupon created', data: coupon })
  } catch (error) {
    next(error)
  }
}

export const updateAdminCoupon: RequestHandler = async (request, response, next) => {
  try {
    const coupon = await Coupon.findByIdAndUpdate(request.params.couponId, { ...request.body, code: request.body.code?.toUpperCase() }, { new: true, runValidators: true }).lean()
    if (!coupon) throw new AppError(404, 'Coupon not found')
    void recordAudit(request.user, {
      action: 'coupon.update',
      entityType: 'Coupon',
      entityId: String(coupon._id),
      summary: `Updated coupon code ${coupon.code}`,
    }, request.ip)
    response.json({ success: true, message: 'Coupon updated', data: coupon })
  } catch (error) {
    next(error)
  }
}

export const uploadAdminImages: RequestHandler = async (request, response, next) => {
  try {
    const files = request.files as Express.Multer.File[] | undefined
    if (!files?.length) throw new AppError(400, 'At least one image is required')
    const images = await Promise.all(files.map((file) => uploadImage(file.buffer, 'mipri-nature/products')))
    response.status(201).json({ success: true, message: 'Images uploaded', data: images })
  } catch (error) {
    next(error)
  }
}


export const listAdminProducts: RequestHandler = async (request, response, next) => {
  try {
    const search = String(request.query.search || '').trim()
    const category = request.query.category ? String(request.query.category) : undefined
    const productType = request.query.productType ? String(request.query.productType) : undefined
    const stockStatus = request.query.stockStatus ? String(request.query.stockStatus) : undefined
    const active = request.query.active !== undefined ? request.query.active === 'true' : undefined
    const sort = String(request.query.sort || 'newest')

    const filter: Record<string, unknown> = {}
    if (active !== undefined) filter.isActive = active
    if (category) filter.category = category
    if (productType) filter.productType = productType
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } },
      ]
    }
    if (stockStatus === 'out-of-stock') filter.stock = 0
    else if (stockStatus === 'low-stock') {
      filter.stock = { $gt: 0 }
      filter.$expr = { $lte: ['$stock', '$lowStockThreshold'] }
    } else if (stockStatus === 'in-stock') {
      filter.$expr = { $gt: ['$stock', '$lowStockThreshold'] }
    }

    let sortOption: Record<string, 1 | -1> = { createdAt: -1 }
    if (sort === 'price-low') sortOption = { price: 1 }
    else if (sort === 'price-high') sortOption = { price: -1 }
    else if (sort === 'stock-low') sortOption = { stock: 1 }
    else if (sort === 'stock-high') sortOption = { stock: -1 }
    else if (sort === 'name') sortOption = { name: 1 }

    const page = request.query.page ? Math.max(1, Number(request.query.page)) : 1
    const limit = request.query.limit ? Math.min(100, Math.max(1, Number(request.query.limit))) : 0

    const query = Product.find(filter).populate('category', 'name slug').sort(sortOption)
    if (limit > 0) {
      const total = await Product.countDocuments(filter)
      const data = await query.skip((page - 1) * limit).limit(limit).lean()
      response.json({
        success: true,
        data,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      })
      return
    }

    const data = await query.lean()
    response.json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const getAdminProduct: RequestHandler = async (request, response, next) => {
  try {
    const product = await Product.findById(request.params.productId).populate('category', 'name slug').lean()
    if (!product) throw new AppError(404, 'Product not found')
    response.json({ success: true, data: product })
  } catch (error) {
    next(error)
  }
}

/** Fields an admin may set on a product. Everything else (ratings, counts, _id, operators) is ignored. */
const PRODUCT_WRITABLE_FIELDS = [
  'name', 'slug', 'description', 'shortDescription', 'sku', 'category', 'subcategory',
  'productType', 'brand', 'images', 'price', 'originalPrice', 'costPrice', 'stock',
  'lowStockThreshold', 'weight', 'unit', 'availableSizes', 'variants', 'ingredients',
  'benefits', 'usageInstructions', 'specifications', 'tags', 'isFeatured', 'isBestSeller',
  'isNew', 'isActive',
] as const

function pickProductFields(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const key of PRODUCT_WRITABLE_FIELDS) {
    if (body[key] !== undefined) out[key] = body[key]
  }
  return out
}

export const createAdminProduct: RequestHandler = async (request, response, next) => {
  try {
    const fields = pickProductFields(request.body)
    // Explicit uniqueness checks give deterministic 409s even before indexes finish building.
    if (fields.sku && await Product.exists({ sku: String(fields.sku).toUpperCase() })) throw new AppError(409, 'A product with this SKU already exists. Choose a different SKU.')
    if (fields.slug && await Product.exists({ slug: String(fields.slug).toLowerCase() })) throw new AppError(409, 'A product with this URL slug already exists. Choose a different slug.')
    const product = await Product.create(fields)
    void recordAudit(request.user, {
      action: 'product.create',
      entityType: 'Product',
      entityId: product._id.toString(),
      summary: `Created product "${product.name}" (SKU: ${product.sku})`,
      metadata: { sku: product.sku, price: product.price },
    }, request.ip)

    response.status(201).json({ success: true, message: 'Product created', data: product })
  } catch (error) {
    try { rethrowProductError(error) } catch (mapped) { next(mapped) }
  }
}

export const updateAdminProduct: RequestHandler = async (request, response, next) => {
  try {
    const fields = pickProductFields(request.body)
    if (fields.sku && await Product.exists({ sku: String(fields.sku).toUpperCase(), _id: { $ne: request.params.productId } })) throw new AppError(409, 'A product with this SKU already exists. Choose a different SKU.')
    if (fields.slug && await Product.exists({ slug: String(fields.slug).toLowerCase(), _id: { $ne: request.params.productId } })) throw new AppError(409, 'A product with this URL slug already exists. Choose a different slug.')
    const product = await Product.findByIdAndUpdate(request.params.productId, fields, { new: true, runValidators: true }).lean()
    if (!product) throw new AppError(404, 'Product not found')

    void recordAudit(request.user, {
      action: 'product.update',
      entityType: 'Product',
      entityId: product._id.toString(),
      summary: `Updated product "${product.name}"`,
      metadata: { sku: product.sku },
    }, request.ip)

    response.json({ success: true, message: 'Product updated', data: product })
  } catch (error) {
    try { rethrowProductError(error) } catch (mapped) { next(mapped) }
  }
}

export const duplicateAdminProduct: RequestHandler = async (request, response, next) => {
  try {
    const existing = await Product.findById(request.params.productId).lean()
    if (!existing) throw new AppError(404, 'Original product not found')

    const timestamp = Date.now().toString(36).slice(-4)
    const newSku = `${existing.sku}-COPY-${timestamp}`.toUpperCase()
    const newSlug = `${existing.slug}-copy-${timestamp}`

    const { _id, createdAt: _cAt, updatedAt: _uAt, ...rest } = existing as any
    const duplicated = await Product.create({
      ...rest,
      name: `${existing.name} (Copy)`,
      sku: newSku,
      slug: newSlug,
      isFeatured: false,
      isBestSeller: false,
    })

    void recordAudit(request.user, {
      action: 'product.duplicate',
      entityType: 'Product',
      entityId: duplicated._id.toString(),
      summary: `Duplicated product "${existing.name}" as "${duplicated.name}"`,
    }, request.ip)

    response.status(201).json({ success: true, message: 'Product duplicated successfully', data: duplicated })
  } catch (error) {
    next(error)
  }
}

export const deleteAdminProduct: RequestHandler = async (request, response, next) => {
  try {
    const productId = request.params.productId
    const hasOrders = await Order.exists({ 'items.product': productId })
    let product: any = null

    if (hasOrders) {
      product = await Product.findByIdAndUpdate(productId, { isActive: false }, { new: true }).lean()
    } else {
      product = await Product.findByIdAndDelete(productId).lean()
    }

    if (!product) throw new AppError(404, 'Product not found')

    void recordAudit(request.user, {
      action: 'product.delete',
      entityType: 'Product',
      entityId: String(productId),
      summary: hasOrders ? `Deactivated product "${product.name}" (referenced by orders)` : `Deleted product "${product.name}"`,
    }, request.ip)

    response.json({
      success: true,
      message: hasOrders ? 'Product archived/deactivated (has order history)' : 'Product deleted successfully',
      data: product,
    })
  } catch (error) {
    next(error)
  }
}


export const updateAdminStock: RequestHandler = async (request, response, next) => {
  try {
    const product = await Product.findById(request.params.productId)
    if (!product) throw new AppError(404, 'Product not found')

    const previousStock = product.stock
    const newStock = request.body.stock as number
    product.stock = newStock
    await product.save()

    await StockMovement.create({
      product: product._id,
      productName: product.name,
      sku: product.sku,
      movementType: newStock >= previousStock ? 'restock' : 'adjustment',
      quantity: Math.abs(newStock - previousStock),
      previousStock,
      newStock,
      reason: 'Quick stock update from products table',
      performedBy: request.user?._id,
      performedByName: request.user?.name || 'Admin',
    })
    void recordAudit(request.user, {
      action: 'inventory.adjust',
      entityType: 'Product',
      entityId: product._id.toString(),
      summary: `Stock for "${product.name}" changed from ${previousStock} to ${newStock}`,
      metadata: { previousStock, newStock },
    }, request.ip)

    response.json({ success: true, message: 'Stock updated', data: product.toObject() })
  } catch (error) {
    next(error)
  }
}

