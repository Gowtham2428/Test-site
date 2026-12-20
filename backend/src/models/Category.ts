import { Schema, model, type Types } from 'mongoose'

export interface CategoryFields {
  name: string
  slug: string
  description?: string
  image?: string
  parentCategory?: Types.ObjectId
  isActive: boolean
  displayOrder: number
}

const categorySchema = new Schema<CategoryFields>({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  description: { type: String, trim: true, maxlength: 500 },
  image: { type: String, trim: true },
  parentCategory: { type: Schema.Types.ObjectId, ref: 'Category' },
  isActive: { type: Boolean, default: true, index: true },
  displayOrder: { type: Number, default: 0 },
}, { timestamps: true })

categorySchema.index({ isActive: 1, displayOrder: 1 })

export const Category = model<CategoryFields>('Category', categorySchema)
