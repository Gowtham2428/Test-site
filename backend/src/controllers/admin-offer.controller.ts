import type { RequestHandler } from 'express'
import { Offer, offerStatus } from '../models/Offer.js'
import { AppError } from '../middleware/error.middleware.js'
import { assertOfferValue, assertOfferWindow, recomputeOfferPrices, toObjectIds } from '../services/offer.service.js'
import { recordAudit } from '../services/audit.service.js'

export const listAdminOffers: RequestHandler = async (_request, response, next) => {
  try {
    const rawOffers = await Offer.find()
      .populate('products', 'name slug price images')
      .populate('categories', 'name slug')
      .sort({ createdAt: -1 })
      .lean()

    const now = new Date()
    const offers = rawOffers.map((o) => ({
      ...o,
      computedStatus: offerStatus(o, now),
    }))

    response.json({ success: true, data: offers })
  } catch (error) {
    next(error)
  }
}

export const getAdminOffer: RequestHandler = async (request, response, next) => {
  try {
    const offer = await Offer.findById(request.params.offerId)
      .populate('products', 'name slug price images')
      .populate('categories', 'name slug')
      .lean()
    if (!offer) throw new AppError(404, 'Offer not found')

    response.json({
      success: true,
      data: {
        ...offer,
        computedStatus: offerStatus(offer),
      },
    })
  } catch (error) {
    next(error)
  }
}

export const createAdminOffer: RequestHandler = async (request, response, next) => {
  try {
    const { name, description, scope, discountType, discountValue, products, categories, startDate, endDate, isActive, priority } = request.body

    const start = new Date(startDate)
    const end = new Date(endDate)
    assertOfferWindow(start, end)
    assertOfferValue(discountType, discountValue)

    const offer = await Offer.create({
      name,
      description,
      scope,
      discountType,
      discountValue,
      products: scope === 'product' ? toObjectIds(products) : [],
      categories: scope === 'category' ? toObjectIds(categories) : [],
      startDate: start,
      endDate: end,
      isActive: isActive !== false,
      priority: priority || 0,
      createdBy: request.user?._id,
      createdByName: request.user?.name || 'Admin',
    })

    void recomputeOfferPrices().catch((err) => console.error('Price recompute error:', err))

    void recordAudit(request.user, {
      action: 'offer.create',
      entityType: 'Offer',
      entityId: String(offer._id),
      summary: `Created offer "${name}" (${discountType}: ${discountValue})`,
      metadata: { scope, discountType, discountValue },
    }, request.ip)

    response.status(201).json({
      success: true,
      message: 'Offer created successfully',
      data: { ...offer.toObject(), computedStatus: offerStatus(offer) },
    })
  } catch (error) {
    next(error)
  }
}

export const updateAdminOffer: RequestHandler = async (request, response, next) => {
  try {
    const { offerId } = request.params
    const offer = await Offer.findById(offerId)
    if (!offer) throw new AppError(404, 'Offer not found')

    const { name, description, scope, discountType, discountValue, products, categories, startDate, endDate, isActive, priority } = request.body

    if (startDate || endDate) {
      const start = new Date(startDate || offer.startDate)
      const end = new Date(endDate || offer.endDate)
      assertOfferWindow(start, end)
      offer.startDate = start
      offer.endDate = end
    }

    if (discountType !== undefined || discountValue !== undefined) {
      const type = discountType ?? offer.discountType
      const val = discountValue ?? offer.discountValue
      assertOfferValue(type, val)
      offer.discountType = type
      offer.discountValue = val
    }

    if (name !== undefined) offer.name = name
    if (description !== undefined) offer.description = description
    if (scope !== undefined) offer.scope = scope
    if (products !== undefined) offer.products = toObjectIds(products)
    if (categories !== undefined) offer.categories = toObjectIds(categories)
    if (isActive !== undefined) offer.isActive = isActive
    if (priority !== undefined) offer.priority = priority

    await offer.save()
    void recomputeOfferPrices().catch((err) => console.error('Price recompute error:', err))

    void recordAudit(request.user, {
      action: 'offer.update',
      entityType: 'Offer',
      entityId: offer._id.toString(),
      summary: `Updated offer "${offer.name}"`,
      metadata: { isActive: offer.isActive },
    }, request.ip)

    response.json({
      success: true,
      message: 'Offer updated successfully',
      data: { ...offer.toObject(), computedStatus: offerStatus(offer) },
    })
  } catch (error) {
    next(error)
  }
}

export const deleteAdminOffer: RequestHandler = async (request, response, next) => {
  try {
    const { offerId } = request.params
    const offer = await Offer.findByIdAndDelete(offerId)
    if (!offer) throw new AppError(404, 'Offer not found')

    void recomputeOfferPrices().catch((err) => console.error('Price recompute error:', err))

    void recordAudit(request.user, {
      action: 'offer.delete',
      entityType: 'Offer',
      entityId: offer._id.toString(),
      summary: `Deleted offer "${offer.name}"`,
    }, request.ip)

    response.json({ success: true, message: 'Offer deleted successfully' })
  } catch (error) {
    next(error)
  }
}
