import type { RequestHandler } from 'express'
import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import { User } from '../models/User.js'
import { AppError } from '../middleware/error.middleware.js'
import { sendPasswordResetEmail } from '../services/email.service.js'
import { createAccessToken, createRefreshToken, loginUser, refreshTokenMaxAge, registerUser, sanitizeUser, userFromRefreshToken, accessTokenMaxAge } from '../services/auth.service.js'
import { sendWelcomeEmail } from '../services/email.service.js'

const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, maxAge: accessTokenMaxAge, path: '/' }
const refreshCookieOptions = { ...cookieOptions, maxAge: refreshTokenMaxAge }

export const register: RequestHandler = async (request, response, next) => {
  try {
    const user = await registerUser(request.body)
    response.cookie('mipri_access_token', createAccessToken(user), cookieOptions)
    response.cookie('mipri_refresh_token', createRefreshToken(user), refreshCookieOptions)
    void sendWelcomeEmail(user.email, user.name)
    response.status(201).json({ success: true, message: 'Account created successfully', data: { user: sanitizeUser(user) } })
  } catch (error) { next(error) }
}

export const login: RequestHandler = async (request, response, next) => {
  try {
    const user = await loginUser(request.body)
    response.cookie('mipri_access_token', createAccessToken(user), cookieOptions)
    response.cookie('mipri_refresh_token', createRefreshToken(user), refreshCookieOptions)
    response.json({ success: true, message: 'Signed in successfully', data: { user: sanitizeUser(user) } })
  } catch (error) { next(error) }
}

export const refresh: RequestHandler = async (request, response, next) => {
  try {
    const token = request.cookies?.mipri_refresh_token as string | undefined
    if (!token) throw new AppError(401, 'Authentication required')
    const user = await userFromRefreshToken(token)
    response.cookie('mipri_access_token', createAccessToken(user), cookieOptions)
    response.json({ success: true, message: 'Session refreshed', data: { user: sanitizeUser(user) } })
  } catch (error) {
    response.clearCookie('mipri_access_token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' })
    response.clearCookie('mipri_refresh_token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' })
    next(error instanceof AppError ? error : new AppError(401, 'Authentication required'))
  }
}

export const logout: RequestHandler = (_request, response) => {
  const clearOptions = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' }
  response.clearCookie('mipri_access_token', clearOptions)
  response.clearCookie('mipri_refresh_token', clearOptions)
  response.json({ success: true, message: 'Signed out successfully' })
}

export const currentUser: RequestHandler = (request, response) => {
  response.json({ success: true, data: { user: sanitizeUser(request.user!) } })
}

export const updateProfile: RequestHandler = async (request, response, next) => { try { const user = await User.findByIdAndUpdate(request.user!._id, { name: request.body.name, phone: request.body.phone }, { new: true, runValidators: true }); if (!user) throw new AppError(404, 'User not found'); response.json({ success: true, message: 'Profile updated', data: { user: sanitizeUser(user) } }) } catch (error) { next(error) } }
export const changePassword: RequestHandler = async (request, response, next) => { try { const user = await User.findById(request.user!._id).select('+password'); if (!user || !(await bcrypt.compare(request.body.currentPassword, user.password))) throw new AppError(400, 'Current password is incorrect'); user.password = await bcrypt.hash(request.body.newPassword, 12); await user.save(); response.clearCookie('mipri_access_token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' }); response.json({ success: true, message: 'Password changed; please sign in again' }) } catch (error) { next(error) } }
export const forgotPassword: RequestHandler = async (request, response, next) => { try { const user = await User.findOne({ email: request.body.email.toLowerCase() }).select('+resetPasswordTokenHash +resetPasswordExpiresAt'); if (user) { const token = crypto.randomBytes(32).toString('hex'); user.resetPasswordTokenHash = crypto.createHash('sha256').update(token).digest('hex'); user.resetPasswordExpiresAt = new Date(Date.now() + 60 * 60 * 1000); await user.save(); void sendPasswordResetEmail(user.email, token) } response.json({ success: true, message: 'If an account matches those details, a reset message has been sent' }) } catch (error) { next(error) } }
export const resetPassword: RequestHandler = async (request, response, next) => { try { const tokenHash = crypto.createHash('sha256').update(request.body.token).digest('hex'); const user = await User.findOne({ resetPasswordTokenHash: tokenHash, resetPasswordExpiresAt: { $gt: new Date() } }).select('+resetPasswordTokenHash +resetPasswordExpiresAt'); if (!user) throw new AppError(400, 'Reset token is invalid or expired'); user.password = await bcrypt.hash(request.body.password, 12); user.resetPasswordTokenHash = undefined; user.resetPasswordExpiresAt = undefined; await user.save(); response.json({ success: true, message: 'Password reset successfully' }) } catch (error) { next(error) } }
