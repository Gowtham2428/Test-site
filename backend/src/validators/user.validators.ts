import { z } from 'zod'

export const updateProfileSchema = z.object({ name: z.string().trim().min(2).max(100), phone: z.string().trim().max(30).optional() })
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: z.string().min(8).max(128) })
export const forgotPasswordSchema = z.object({ email: z.string().trim().email().max(254) })
export const resetPasswordSchema = z.object({ token: z.string().min(20), password: z.string().min(8).max(128) })
