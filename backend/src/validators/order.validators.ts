import { z } from 'zod'

const addressSchema = z.object({
  name: z.string().trim().min(2).max(100),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().min(2).max(80).default('India'),
})

export const createOrderSchema = z.object({
  shippingAddress: addressSchema,
  billingAddress: addressSchema.optional(),
  paymentMethod: z.enum(['cod', 'razorpay']),
  couponCode: z.string().trim().max(40).optional(),
})

export const cancelOrderSchema = z.object({ reason: z.string().trim().min(3).max(300) })
export const updateOrderStatusSchema = z.object({
  status: z.enum(['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Returned']),
  trackingNumber: z.string().trim().max(100).optional(),
})
export const refundOrderSchema = z.object({
  reason: z.string().trim().min(3).max(300).optional(),
})
