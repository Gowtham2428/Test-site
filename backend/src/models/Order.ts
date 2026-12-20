import { Schema, model, type Types } from 'mongoose'

export type OrderStatus = 'Pending' | 'Confirmed' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled' | 'Returned'
export type PaymentStatus = 'Pending' | 'Paid' | 'Failed' | 'Refunded'

export interface OrderAddress {
  name: string
  line1: string
  line2?: string
  city: string
  state: string
  postalCode: string
  country: string
}

export interface OrderItem {
  product: Types.ObjectId
  name: string
  slug: string
  variant?: string
  price: number
  originalPrice?: number
  costPrice: number
  quantity: number
  productSnapshotAtSale: Record<string, unknown>
}

export interface OrderFields {
  user: Types.ObjectId
  orderNumber: string
  items: OrderItem[]
  shippingAddress: OrderAddress
  billingAddress?: OrderAddress
  subtotal: number
  discount: number
  shippingCharge: number
  tax: number
  totalAmount: number
  paymentMethod: 'cod' | 'razorpay'
  paymentStatus: PaymentStatus
  orderStatus: OrderStatus
  paymentReference?: string
  paymentOrderId?: string
  couponCode?: string
  trackingNumber?: string
  cancellationDetails?: { reason: string; cancelledAt: Date }
  refundDetails?: { reason: string; refundedAt: Date; referrer?: string }
  createdAt: Date
  updatedAt: Date
}

const addressSchema = new Schema<OrderAddress>({
  name: { type: String, required: true, trim: true },
  line1: { type: String, required: true, trim: true },
  line2: { type: String, trim: true },
  city: { type: String, required: true, trim: true },
  state: { type: String, required: true, trim: true },
  postalCode: { type: String, required: true, trim: true },
  country: { type: String, required: true, trim: true, default: 'India' },
}, { _id: false })

const itemSchema = new Schema<OrderItem>({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  slug: { type: String, required: true },
  variant: { type: String },
  price: { type: Number, required: true, min: 0 },
  originalPrice: { type: Number, min: 0 },
  costPrice: { type: Number, min: 0, default: 0 },
  quantity: { type: Number, required: true, min: 1 },
  productSnapshotAtSale: { type: Schema.Types.Mixed, default: {} },
}, { _id: false })

const orderSchema = new Schema<OrderFields>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  orderNumber: { type: String, required: true, unique: true, index: true },
  items: { type: [itemSchema], required: true, validate: (items: OrderItem[]) => items.length > 0 },
  shippingAddress: { type: addressSchema, required: true },
  billingAddress: { type: addressSchema },
  subtotal: { type: Number, required: true, min: 0 },
  discount: { type: Number, required: true, min: 0, default: 0 },
  shippingCharge: { type: Number, required: true, min: 0, default: 0 },
  tax: { type: Number, required: true, min: 0, default: 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  paymentMethod: { type: String, enum: ['cod', 'razorpay'], required: true },
  paymentStatus: { type: String, enum: ['Pending', 'Paid', 'Failed', 'Refunded'], default: 'Pending', index: true },
  orderStatus: { type: String, enum: ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Returned'], default: 'Pending', index: true },
  paymentReference: { type: String, trim: true },
  paymentOrderId: { type: String, trim: true, index: true },
  couponCode: { type: String, uppercase: true, trim: true },
  trackingNumber: { type: String, trim: true },
  cancellationDetails: { reason: String, cancelledAt: Date },
  refundDetails: {
    reason: { type: String, trim: true, maxlength: 300 },
    refundedAt: Date,
    referrer: { type: String, trim: true, maxlength: 120 },
  },
}, { timestamps: true })

orderSchema.index({ user: 1, createdAt: -1 })

export const Order = model<OrderFields>('Order', orderSchema)
