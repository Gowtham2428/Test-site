import { Schema, model, type Types } from 'mongoose'

export type ProductType = 'finished-product' | 'raw-ingredient' | 'DIY-supply'

export interface ProductVariant {
  name: string
  price?: number
  stock?: number
  sku?: string
  unit?: 'mg' | 'g' | 'gm' | 'kg' | 'ml' | 'l' | 'piece'
}

export interface ProductFields {
  name: string
  slug: string
  description: string
  shortDescription?: string
  sku: string
  category: Types.ObjectId
  subcategory?: Types.ObjectId
  productType: ProductType
  brand: string
  images: string[]
  price: number
  originalPrice?: number
  costPrice?: number
  stock: number
  lowStockThreshold: number
  weight?: number
  unit?: string
  availableSizes: string[]
  variants: ProductVariant[]
  ingredients: string[]
  benefits: string[]
  usageInstructions?: string
  specifications: Record<string, string>
  tags: string[]
  averageRating: number
  reviewCount: number
  isFeatured: boolean
  isBestSeller: boolean
  isNew: boolean
  isActive: boolean
}

const variantSchema = new Schema<ProductVariant>({
  name: { type: String, required: true, trim: true },
  price: { type: Number, min: 0 },
  stock: { type: Number, min: 0 },
  sku: { type: String, trim: true },
  unit: { type: String, enum: ['mg', 'g', 'gm', 'kg', 'ml', 'l', 'piece'] },
}, { _id: false })

const productSchema = new Schema<ProductFields>({
  name: { type: String, required: true, trim: true, maxlength: 180 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  description: { type: String, required: true, trim: true },
  shortDescription: { type: String, trim: true, maxlength: 300 },
  sku: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
  category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  subcategory: { type: Schema.Types.ObjectId, ref: 'Category' },
  productType: { type: String, enum: ['finished-product', 'raw-ingredient', 'DIY-supply'], required: true, index: true },
  brand: { type: String, default: 'Mipri Nature', trim: true },
  images: { type: [String], default: [] },
  price: { type: Number, required: true, min: 0, index: true },
  originalPrice: { type: Number, min: 0 },
  costPrice: { type: Number, min: 0, default: 0 },
  stock: { type: Number, required: true, min: 0, default: 0, index: true },
  lowStockThreshold: { type: Number, min: 0, default: 5 },
  weight: { type: Number, min: 0 },
  unit: { type: String, trim: true },
  availableSizes: { type: [String], default: [] },
  variants: { type: [variantSchema], default: [] },
  ingredients: { type: [String], default: [] },
  benefits: { type: [String], default: [] },
  usageInstructions: { type: String, trim: true },
  specifications: { type: Map, of: String, default: {} },
  tags: { type: [String], default: [], index: true },
  averageRating: { type: Number, min: 0, max: 5, default: 0 },
  reviewCount: { type: Number, min: 0, default: 0 },
  isFeatured: { type: Boolean, default: false, index: true },
  isBestSeller: { type: Boolean, default: false, index: true },
  isNew: { type: Boolean, default: false, index: true },
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true, suppressReservedKeysWarning: true })

productSchema.index({ name: 'text', description: 'text', tags: 'text' })
productSchema.index({ isActive: 1, createdAt: -1 })

export const Product = model<ProductFields>('Product', productSchema)
