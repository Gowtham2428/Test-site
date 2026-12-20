import { Types } from 'mongoose'
import { Offer, offerStatus, type OfferFields } from '../models/Offer.js'
import { Product } from '../models/Product.js'
import { AppError } from '../middleware/error.middleware.js'

export interface ResolvedPrice {
  price: number
  originalPrice: number
  discountPercent: number
  offerId?: string
  offerName?: string
}

type OfferLike = Pick<OfferFields, 'name' | 'scope' | 'discountType' | 'discountValue' | 'startDate' | 'endDate' | 'isActive' | 'priority'> & { _id?: unknown; products?: unknown[]; categories?: unknown[] }

function applyDiscount(basePrice: number, offer: OfferLike): number {
  let next = basePrice
  if (offer.discountType === 'percentage') next = basePrice - basePrice * offer.discountValue / 100
  else if (offer.discountType === 'fixed') next = basePrice - offer.discountValue
  else if (offer.discountType === 'sale-price') next = offer.discountValue
  // Never allow zero or negative payable prices.
  return Math.max(0.01, Math.round(next * 100) / 100)
}

/**
 * Resolve the best (lowest) active offer price for a single product.
 * Called by product listing so the storefront always reflects live offers.
 */
export function resolveOfferPrice(product: { price: number; category?: unknown; _id?: unknown }, offers: OfferLike[], now = new Date()): ResolvedPrice {
  const base: ResolvedPrice = { price: product.price, originalPrice: product.price, discountPercent: 0 }
  const categoryId = typeof product.category === 'object' && product.category !== null && '_id' in product.category
    ? String((product.category as { _id: unknown })._id)
    : String(product.category ?? '')
  const productId = String(product._id ?? '')

  const applicable = offers.filter((offer) => {
    if (offerStatus(offer, now) !== 'active') return false
    if (offer.scope === 'product') {
      const ids = (offer as unknown as { products?: unknown[] }).products ?? []
      return ids.some((id) => String(id) === productId)
    }
    const categoryIds = (offer as unknown as { categories?: unknown[] }).categories ?? []
    return categoryIds.some((id) => String(id) === categoryId)
  })

  for (const offer of applicable.sort((a, b) => b.priority - a.priority)) {
    const next = applyDiscount(product.price, offer)
    if (next < base.price) {
      base.price = next
      base.discountPercent = Math.round((1 - next / Math.max(1, product.price)) * 100)
      base.offerId = String(offer._id ?? '')
      base.offerName = offer.name
    }
  }
  return base
}

export async function loadOffersInWindow(now = new Date()): Promise<OfferLike[]> {
  const raw = await Offer.find({ isActive: true, startDate: { $lte: now }, endDate: { $gte: now } }).lean()
  return raw as unknown as OfferLike[]
}

/**
 * Recalculate the stored `price` for every product touched by an offer so that
 * cart, order and storefront numbers agree. Discounts are computed server-side only.
 */
export async function recomputeOfferPrices(): Promise<number> {
  const offers = await loadOffersInWindow()
  const products = await Product.find({ isActive: true }).select('name price originalPrice category').lean()
  let changed = 0
  for (const product of products) {
    const resolved = resolveOfferPrice({ price: product.originalPrice || product.price, category: product.category, _id: product._id }, offers)
    const target = resolved.price
    if (Math.abs(target - product.price) > 0.009) {
      await Product.updateOne({ _id: product._id }, { $set: { price: target, originalPrice: product.originalPrice || product.price } })
      changed += 1
    }
  }
  return changed
}

export function assertOfferWindow(startDate: Date, endDate: Date): void {
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) throw new AppError(400, 'Offer dates are invalid')
  if (endDate <= startDate) throw new AppError(400, 'Offer end date must be after the start date')
}

export function assertOfferValue(discountType: OfferFields['discountType'], discountValue: number): void {
  if (!Number.isFinite(discountValue) || discountValue <= 0) throw new AppError(400, 'Discount value must be greater than zero')
  if (discountType === 'percentage' && discountValue > 90) throw new AppError(400, 'Percentage discounts cannot exceed 90%')
}

export function toObjectIds(values: string[] | undefined): Types.ObjectId[] {
  if (!values?.length) return []
  return values.filter((value) => Types.ObjectId.isValid(value)).map((value) => new Types.ObjectId(value))
}
