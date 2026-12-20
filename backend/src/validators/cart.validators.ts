import { z } from 'zod'

export const addCartItemSchema = z.object({
  productId: z.string().min(1),
  variant: z.string().trim().max(100).optional(),
  quantity: z.coerce.number().int().min(1).max(100),
})

export const updateCartItemSchema = z.object({
  quantity: z.coerce.number().int().min(1).max(100),
})

export const productIdSchema = z.object({ productId: z.string().min(1) })
