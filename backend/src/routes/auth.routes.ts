import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { changePassword, currentUser, forgotPassword, login, logout, refresh, register, resetPassword, updateProfile } from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { validateBody } from '../middleware/validate.middleware.js'
import { loginSchema, registerSchema } from '../validators/auth.validators.js'
import { changePasswordSchema, forgotPasswordSchema, resetPasswordSchema, updateProfileSchema } from '../validators/user.validators.js'

export const authRouter = Router()
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false })

authRouter.post('/register', authLimiter, validateBody(registerSchema), register)
authRouter.post('/login', authLimiter, validateBody(loginSchema), login)
authRouter.post('/logout', logout)
authRouter.post('/refresh', refresh)
authRouter.post('/forgot-password', authLimiter, validateBody(forgotPasswordSchema), forgotPassword)
authRouter.post('/reset-password', authLimiter, validateBody(resetPasswordSchema), resetPassword)
authRouter.get('/me', requireAuth, currentUser)
authRouter.put('/profile', requireAuth, validateBody(updateProfileSchema), updateProfile)
authRouter.post('/change-password', requireAuth, validateBody(changePasswordSchema), changePassword)
