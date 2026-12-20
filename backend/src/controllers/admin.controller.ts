import type { RequestHandler } from 'express'
import { Category } from '../models/Category.js'
import { Coupon } from '../models/Coupon.js'
import { Offer, offerStatus } from '../models/Offer.js'
import { Product } from '../models/Product.js'
import { User } from '../models/User.js'
import { AppError } from '../middleware/error.middleware.js'
import { recordAudit } from '../services/audit.service.js'
import { recomputeOfferPrices } from '../services/offer.service.js'
import { uploadImage } from '../services/media.service.js'

function exactNamePattern(value: string): RegExp {
  return new RegExp(`^${value.replace(/[.*+?^${}()|[\\]\\]/g, '\\\\$&')}$`, 'i')
}

export const listAdminProducts: RequestHandler = async (_request, response, next) => { try { response.json({ success: true, data: await Product.find().populate('category', 'name slug').sort({ createdAt: -1 }).lean() }) } catch (error) { next(error) } }
export const createAdminProduct: RequestHandler = async (request, response, next) => { try { const product = await Product.create(request.body); response.status(201).json({ success: true, message: 'Product created', data: product }) } catch (error) { next(error) } }
export const updateAdminProduct: RequestHandler = async (request, response, next) => { try { const product = await Product.findByIdAndUpdate(request.params.productId, request.body, { new: true, runValidators: true }).lean(); if (!product) throw new AppError(404, 'Product not found'); response.json({ success: true, message: 'Product updated', data: product }) } catch (error) { next(error) } }
export const deleteAdminProduct: RequestHandler = async (request, response, next) => { try { const product = await Product.findByIdAndUpdate(request.params.productId, { isActive: false }, { new: true }).lean(); if (!product) throw new AppError(404, 'Product not found'); response.json({ success: true, message: 'Product deactivated', data: product }) } catch (error) { next(error) } }
export const updateAdminStock: RequestHandler = async (request, response, next) => { try { const product = await Product.findByIdAndUpdate(request.params.productId, { stock: request.body.stock }, { new: true, runValidators: true }).lean(); if (!product) throw new AppError(404, 'Product not found'); response.json({ success: true, message: 'Stock updated', data: product }) } catch (error) { next(error) } }

export const listAdminCategories: RequestHandler = async (_request, response, next) => {
  try {
    const [categories, counts] = await Promise.all([
      Category.find().sort({ displayOrder: 1, name: 1 }).lean(),
      Product.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
    ])
    const countMap = new Map(counts.filter((item) => item._id).map((item) => [String(item._id), item.count]))
    response.json({ success: true, data: categories.map((category) => ({ ...category, productCount: countMap.get(String(category._id)) || 0 })) })
  } catch (error) { next(error) }
}
export const createAdminCategory: RequestHandler = async (request, response, next) => {
  try {
    const name = String(request.body.name).trim()
    const slug = String(request.body.slug).trim().toLowerCase()
    if (await Category.exists({ name: exactNamePattern(name) })) throw new AppError(409, 'A category with this name already exists')
    if (await Category.exists({ slug })) throw new AppError(409, 'A category with this slug already exists')
    const category = await Category.create({ ...request.body, name, slug })
    void recordAudit(request.user, { action: 'category.create', entityType: 'Category', entityId: String(category._id), summary: `Created category "${category.name}"` }, request.ip)
    response.status(201).json({ success: true, message: 'Category created', data: category })
  } catch (error) {
    if ((error as { code?: number }).code === 11000) next(new AppError(409, 'A category with this slug already exists'))
    else next(error)
  }
}
export const updateAdminCategory: RequestHandler = async (request, response, next) => {
  try {
    const existing = await Category.findById(request.params.categoryId)
    if (!existing) throw new AppError(404, 'Category not found')
    const updates = { ...request.body } as Record<string, unknown>
    if (updates.name !== undefined) {
      updates.name = String(updates.name).trim()
      if (await Category.exists({ _id: { $ne: existing._id }, name: exactNamePattern(String(updates.name)) })) throw new AppError(409, 'A category with this name already exists')
    }
    if (updates.slug !== undefined) {
      const slug = String(updates.slug).trim().toLowerCase()
      updates.slug = slug
      if (await Category.exists({ _id: { $ne: existing._id }, slug })) throw new AppError(409, 'A category with this slug already exists')
    }
    const category = await Category.findByIdAndUpdate(request.params.categoryId, updates, { new: true, runValidators: true }).lean()
    if (!category) throw new AppError(404, 'Category not found')
    void recordAudit(request.user, { action: 'category.update', entityType: 'Category', entityId: String(category._id), summary: `Updated category "${category.name}"` }, request.ip)
    response.json({ success: true, message: 'Category updated', data: category })
  } catch (error) {
    if ((error as { code?: number }).code === 11000) next(new AppError(409, 'A category with this slug already exists'))
    else next(error)
  }
}
export const deleteAdminCategory: RequestHandler = async (request, response, next) => {
  try {
    const productCount = await Product.countDocuments({ category: request.params.categoryId })
    if (productCount > 0) throw new AppError(409, `Cannot delete this category while it contains ${productCount} product${productCount === 1 ? '' : 's'}. Reassign the products first.`)
    const category = await Category.findByIdAndUpdate(request.params.categoryId, { isActive: false }, { new: true }).lean()
    if (!category) throw new AppError(404, 'Category not found')
    void recordAudit(request.user, { action: 'category.delete', entityType: 'Category', entityId: String(category._id), summary: `Deactivated category "${category.name}"` }, request.ip)
    response.json({ success: true, message: 'Category deactivated', data: category })
  } catch (error) { next(error) }
}

export const listAdminCustomers: RequestHandler = async (_request, response, next) => { try { response.json({ success: true, data: await User.find().select('-password').sort({ createdAt: -1 }).lean() }) } catch (error) { next(error) } }
export const updateCustomerStatus: RequestHandler = async (request, response, next) => { try { const user = await User.findByIdAndUpdate(request.params.userId, { accountStatus: request.body.accountStatus }, { new: true, runValidators: true }).select('-password').lean(); if (!user) throw new AppError(404, 'Customer not found'); response.json({ success: true, message: 'Customer status updated', data: user }) } catch (error) { next(error) } }

export const listAdminCoupons: RequestHandler = async (_request, response, next) => { try { response.json({ success: true, data: await Coupon.find().sort({ createdAt: -1 }).lean() }) } catch (error) { next(error) } }

function assertCouponValueConsistency(coupon: { discountType: string; discountValue: number; maximumDiscount?: number }): void {
  if (!Number.isFinite(coupon.discountValue) || coupon.discountValue <= 0) throw new AppError(400, 'Discount value must be greater than zero')
  if (coupon.discountType === 'percentage') {
    if (coupon.discountValue > 100) throw new AppError(400, 'Percentage discount cannot exceed 100%')
    if (coupon.maximumDiscount !== undefined && coupon.maximumDiscount <= 0) throw new AppError(400, 'Maximum discount must be greater than zero')
  }
}

export const createAdminCoupon: RequestHandler = async (request, response, next) => {
  try {
    const body = request.body as { code: string; discountType: string; discountValue: number; maximumDiscount?: number; startDate: Date; expiryDate: Date }
    assertCouponValueConsistency({ discountType: body.discountType, discountValue: body.discountValue, maximumDiscount: body.maximumDiscount })
    const start = new Date(body.startDate)
    const end = new Date(body.expiryDate)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw new AppError(400, 'Coupon dates are invalid')
    if (end <= start) throw new AppError(400, 'Expiry date must be after the start date')
    if (body.discountType === 'percentage' && body.maximumDiscount !== undefined && body.maximumDiscount > body.discountValue) {
      throw new AppError(400, 'Maximum discount cannot exceed the percentage value')
    }
    const code = String(request.body.code).toUpperCase()
    if (await Coupon.exists({ code })) throw new AppError(409, 'A coupon with this code already exists. Coupon codes must be unique.')
    const coupon = await Coupon.create({ ...request.body, code })
    void recordAudit(request.user, {
      action: 'coupon.create',
      entityType: 'Coupon',
      entityId: String(coupon._id),
      summary: `Created coupon "${coupon.code}" (${coupon.discountType}: ${coupon.discountValue})`,
      metadata: { code: coupon.code, discountType: coupon.discountType },
    }, request.ip)
    response.status(201).json({ success: true, message: 'Coupon created', data: coupon })
  } catch (error) {
    if (error instanceof AppError) { next(error); return }
    const err = error as { code?: number; message?: string }
    if (err.code === 11000) {
      next(new AppError(409, 'A coupon with this code already exists. Coupon codes must be unique.'))
      return
    }
    next(error)
  }
}
export const updateAdminCoupon: RequestHandler = async (request, response, next) => {
  try {
    const patch = request.body as Record<string, unknown>
    if (patch.startDate || patch.expiryDate) {
      const existing = await Coupon.findById(request.params.couponId).lean()
      const start = new Date(String(patch.startDate || existing?.startDate))
      const end = new Date(String(patch.expiryDate || existing?.expiryDate))
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
        throw new AppError(400, 'Expiry date must be after the start date')
      }
    }
    const coupon = await Coupon.findByIdAndUpdate(request.params.couponId, { ...request.body, code: request.body.code ? String(request.body.code).toUpperCase() : undefined }, { new: true, runValidators: true }).lean()
    if (!coupon) throw new AppError(404, 'Coupon not found')
    void recordAudit(request.user, {
      action: 'coupon.update',
      entityType: 'Coupon',
      entityId: String(coupon._id),
      summary: `Updated coupon "${coupon.code}"`,
      metadata: { isActive: coupon.isActive },
    }, request.ip)
    response.json({ success: true, message: 'Coupon updated', data: coupon })
  } catch (error) {
    if (error instanceof AppError) { next(error); return }
    const err = error as { code?: number }
    if (err.code === 11000) { next(new AppError(409, 'A coupon with this code already exists. Coupon codes must be unique.')); return }
    next(error)
  }
}
export const deleteAdminCoupon: RequestHandler = async (request, response, next) => {
  try {
    const coupon = await Coupon.findById(request.params.couponId).lean()
    if (!coupon) throw new AppError(404, 'Coupon not found')
    if (coupon.usedCount > 0) {
      // Deactivate instead of deleting so order history stays consistent.
      const deactivated = await Coupon.findByIdAndUpdate(request.params.couponId, { isActive: false }, { new: true }).lean()
      void recordAudit(request.user, {
        action: 'coupon.update',
        entityType: 'Coupon',
        entityId: String(coupon._id),
        summary: `Deactivated coupon "${coupon.code}" (in use by ${coupon.usedCount} order${coupon.usedCount === 1 ? '' : 's'})`,
        metadata: { usedCount: coupon.usedCount, deactivated: true },
      }, request.ip)
      response.json({ success: true, message: `Coupon "${coupon.code}" has ${coupon.usedCount} recorded use(s) and cannot be deleted; it was deactivated instead`, data: deactivated })
      return
    }
    await Coupon.findByIdAndDelete(request.params.couponId)
    void recordAudit(request.user, {
      action: 'coupon.delete',
      entityType: 'Coupon',
      entityId: String(coupon._id),
      summary: `Deleted coupon "${coupon.code}"`,
    }, request.ip)
    response.json({ success: true, message: 'Coupon deleted' })
  } catch (error) { next(error) }
}

export const updateCouponStatus: RequestHandler = async (request, response, next) => {
  try {
    const { isActive } = request.body as { isActive: boolean }
    const coupon = await Coupon.findByIdAndUpdate(request.params.couponId, { isActive }, { new: true, runValidators: true }).lean()
    if (!coupon) throw new AppError(404, 'Coupon not found')
    void recordAudit(request.user, {
      action: 'coupon.status',
      entityType: 'Coupon',
      entityId: String(coupon._id),
      summary: `${isActive ? 'Activated' : 'Deactivated'} coupon "${coupon.code}"`,
      metadata: { isActive },
    }, request.ip)
    response.json({ success: true, message: `Coupon ${isActive ? 'activated' : 'deactivated'}`, data: coupon })
  } catch (error) { next(error) }
}

export const updateOfferStatus: RequestHandler = async (request, response, next) => {
  try {
    const { isActive } = request.body as { isActive: boolean }
    const offer = await Offer.findByIdAndUpdate(request.params.offerId, { isActive }, { new: true, runValidators: true }).lean()
    if (!offer) throw new AppError(404, 'Offer not found')
    void recordAudit(request.user, {
      action: 'offer.status',
      entityType: 'Offer',
      entityId: String(offer._id),
      summary: `${isActive ? 'Activated' : 'Deactivated'} offer "${offer.name}"`,
      metadata: { isActive },
    }, request.ip)
    void recomputeOfferPrices().catch((err) => console.error('Price recompute error:', err))
    response.json({ success: true, message: `Offer ${isActive ? 'activated' : 'deactivated'}`, data: { ...offer, computedStatus: offerStatus(offer) } })
  } catch (error) { next(error) }
}

export const uploadAdminImages: RequestHandler = async (request, response, next) => { try { const files = request.files as Express.Multer.File[] | undefined; if (!files?.length) throw new AppError(400, 'At least one image is required'); const images = await Promise.all(files.map((file) => uploadImage(file.buffer, 'mipri-nature/products'))); response.status(201).json({ success: true, message: 'Images uploaded', data: images }) } catch (error) { next(error) } }
