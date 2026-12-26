import { z } from 'zod'

const optionalStringArray = z.array(z.string().trim().max(200)).optional()
const productVariant = z.object({
  name: z.string().trim().min(1).max(40),
  price: z.coerce.number().min(0).optional(),
  stock: z.coerce.number().int().min(0).optional(),
  sku: z.string().trim().max(80).optional(),
  unit: z.enum(['mg', 'g', 'gm', 'kg', 'ml', 'l', 'piece']).optional(),
})

export const productAdminSchema = z.object({
  name: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(180),
  description: z.string().trim().min(10),
  sku: z.string().trim().min(2).max(80),
  category: z.string().min(1),
  subcategory: z.string().optional(),
  productType: z.enum(['finished-product', 'raw-ingredient', 'DIY-supply']),
  brand: z.string().trim().max(100).default('Mipri Nature'),
  images: z.array(z.string().url()).default([]),
  price: z.coerce.number().min(0, 'Price cannot be negative'),
  originalPrice: z.coerce.number().min(0).optional(),
  costPrice: z.coerce.number().min(0, 'Cost price cannot be negative').default(0),
  stock: z.coerce.number().int('Stock must be a whole number').min(0, 'Stock cannot be negative'),
  lowStockThreshold: z.coerce.number().int().min(0).default(5),
  shortDescription: z.string().trim().max(300).optional(),
  ingredients: optionalStringArray,
  benefits: optionalStringArray,
  usageInstructions: z.string().trim().optional(),
  availableSizes: optionalStringArray,
  variants: z.array(productVariant).default([]),
  tags: optionalStringArray,
  isFeatured: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  isNew: z.boolean().default(false),
  isActive: z.boolean().default(true),
  weight: z.coerce.number().min(0).optional(),
  unit: z.string().trim().max(20).optional(),
  specifications: z.record(z.string(), z.string()).optional(),
}).passthrough()

export const categoryAdminSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
  image: z.string().url().optional(),
  parentCategory: z.string().optional(),
  isActive: z.boolean().default(true),
  displayOrder: z.coerce.number().int().default(0),
})

export const stockSchema = z.object({
  stock: z.coerce.number().int().min(0),
})

export const stockAdjustmentSchema = z.object({
  adjustmentType: z.enum(['set', 'add', 'subtract']),
  quantity: z.coerce.number().int().positive('Quantity must be greater than zero'),
  reason: z.string().trim().min(2).max(300),
  notes: z.string().trim().max(500).optional(),
})

export const accountStatusSchema = z.object({
  accountStatus: z.enum(['active', 'suspended']),
})

export const couponAdminSchema = z.object({
  code: z.string().trim().min(3).max(40).regex(/^[A-Z0-9-]+$/, 'Code must be A–Z, 0–9 or hyphens only (no spaces)'),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.coerce.number().positive('Discount value must be greater than zero')
    .refine((value) => value <= 90, 'Percentage discounts cannot exceed 90%'),
  minimumOrderAmount: z.coerce.number().min(0).default(0),
  maximumDiscount: z.coerce.number().positive().optional(),
  usageLimit: z.coerce.number().int().positive('Usage limit must be a whole number ≥ 1').optional(),
  perCustomerUsageLimit: z.coerce.number().int().positive('Per-customer usage limit must be a whole number ≥ 1').optional(),
  startDate: z.coerce.date(),
  expiryDate: z.coerce.date(),
  isActive: z.boolean().default(true),
})

export const offerAdminSchema = z.object({
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(400).optional(),
  scope: z.enum(['product', 'category']),
  discountType: z.enum(['percentage', 'fixed', 'sale-price']),
  discountValue: z.coerce.number().positive(),
  products: z.array(z.string()).default([]),
  categories: z.array(z.string()).default([]),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  isActive: z.boolean().default(true),
  priority: z.coerce.number().int().default(0),
})

export const couponStatusSchema = z.object({
  isActive: z.boolean(),
})

export const offerStatusSchema = z.object({
  isActive: z.boolean(),
})

export const storeSettingsSchema = z.object({
  storeName: z.string().trim().min(2, 'Store name must be at least 2 characters').max(120),
  supportEmail: z.string().trim().email('Enter a valid support email').max(200),
  supportPhone: z.string().trim().max(30).optional(),
  currency: z.string().trim().length(3, 'Currency must be a 3-letter code (e.g. INR)').toUpperCase(),
  freeShippingThreshold: z.coerce.number().min(0, 'Cannot be negative'),
  shippingFee: z.coerce.number().min(0, 'Cannot be negative'),
  lowStockDefault: z.coerce.number().int('Must be a whole number').min(0),
  orderNotes: z.string().trim().max(500).optional(),
  maintenanceMessage: z.string().trim().max(300).optional(),
})

export const analyticsEventSchema = z.object({
  anonymousVisitorId: z.string().trim().min(3).max(120),
  sessionId: z.string().trim().min(3).max(120),
  eventType: z.enum(['page_view', 'product_view', 'add_to_cart', 'checkout_start', 'purchase', 'search']),
  pagePath: z.string().trim().max(300).optional(),
  productId: z.string().trim().optional(),
  productSlug: z.string().trim().optional(),
  value: z.coerce.number().min(0).optional(),
  quantity: z.coerce.number().int().min(1).optional(),
  referrer: z.string().trim().max(300).optional(),
  source: z.string().trim().max(80).optional(),
  device: z.string().trim().max(20).optional(),
})

