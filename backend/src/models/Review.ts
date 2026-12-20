import { Schema, model, type Types } from 'mongoose'

export interface ReviewFields {
  user: Types.ObjectId
  product: Types.ObjectId
  rating: number
  title?: string
  comment: string
  verifiedPurchase: boolean
  isApproved: boolean
}

const reviewSchema = new Schema<ReviewFields>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  title: { type: String, trim: true, maxlength: 120 },
  comment: { type: String, required: true, trim: true, minlength: 3, maxlength: 2000 },
  verifiedPurchase: { type: Boolean, default: false },
  isApproved: { type: Boolean, default: false, index: true },
}, { timestamps: true })

reviewSchema.index({ user: 1, product: 1 }, { unique: true })
reviewSchema.index({ product: 1, isApproved: 1, createdAt: -1 })

export const Review = model<ReviewFields>('Review', reviewSchema)
