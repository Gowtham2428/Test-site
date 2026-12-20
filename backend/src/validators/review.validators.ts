import { z } from 'zod'

export const createReviewSchema = z.object({ rating: z.coerce.number().int().min(1).max(5), title: z.string().trim().max(120).optional(), comment: z.string().trim().min(3).max(2000) })
export const reviewApprovalSchema = z.object({ isApproved: z.boolean() })
