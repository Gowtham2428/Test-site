import { Schema, model } from 'mongoose'

export interface CouponFields {
  code: string
  discountType: 'percentage' | 'fixed'
  discountValue: number
  minimumOrderAmount: number
  maximumDiscount?: number
  usageLimit?: number
  usedCount: number
  perCustomerUsageLimit?: number
  startDate: Date
  expiryDate: Date
  isActive: boolean
}

const couponSchema = new Schema<CouponFields>({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
  discountType: { type: String, enum: ['percentage', 'fixed'], required: true },
  discountValue: { type: Number, required: true, min: 0 },
  minimumOrderAmount: { type: Number, min: 0, default: 0 },
  maximumDiscount: { type: Number, min: 0 },
  usageLimit: { type: Number, min: 1 },
  usedCount: { type: Number, min: 0, default: 0 },
  perCustomerUsageLimit: { type: Number, min: 1 },
  startDate: { type: Date, required: true },
  expiryDate: { type: Date, required: true },
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true })

couponSchema.index({ isActive: 1, startDate: 1, expiryDate: 1 })

export const Coupon = model<CouponFields>('Coupon', couponSchema)
