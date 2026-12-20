import { Schema, model, type Types } from 'mongoose'

export type OfferScope = 'product' | 'category'
export type OfferDiscountType = 'percentage' | 'fixed' | 'sale-price'
export type OfferStatus = 'active' | 'scheduled' | 'expired' | 'disabled'

export interface OfferFields {
  name: string
  description?: string
  scope: OfferScope
  discountType: OfferDiscountType
  discountValue: number
  products: Types.ObjectId[]
  categories: Types.ObjectId[]
  startDate: Date
  endDate: Date
  isActive: boolean
  priority: number
  createdBy?: Types.ObjectId
  createdByName?: string
  createdAt: Date
  updatedAt: Date
}

const offerSchema = new Schema<OfferFields>({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, trim: true, maxlength: 400 },
  scope: { type: String, enum: ['product', 'category'], required: true, index: true },
  discountType: { type: String, enum: ['percentage', 'fixed', 'sale-price'], required: true },
  discountValue: { type: Number, required: true, min: 0 },
  products: { type: [{ type: Schema.Types.ObjectId, ref: 'Product' }], default: [], index: true },
  categories: { type: [{ type: Schema.Types.ObjectId, ref: 'Category' }], default: [], index: true },
  startDate: { type: Date, required: true, index: true },
  endDate: { type: Date, required: true, index: true },
  isActive: { type: Boolean, default: true, index: true },
  priority: { type: Number, default: 0 },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  createdByName: { type: String, trim: true, maxlength: 120 },
}, { timestamps: true })

offerSchema.index({ isActive: 1, startDate: 1, endDate: 1 })

export function offerStatus(offer: Pick<OfferFields, 'isActive' | 'startDate' | 'endDate'>, now = new Date()): OfferStatus {
  if (!offer.isActive) return 'disabled'
  if (new Date(offer.startDate) > now) return 'scheduled'
  if (new Date(offer.endDate) < now) return 'expired'
  return 'active'
}

export const Offer = model<OfferFields>('Offer', offerSchema)
