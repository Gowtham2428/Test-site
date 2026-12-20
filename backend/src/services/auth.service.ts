import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { User, type UserDocument } from '../models/User.js'
import { AppError } from '../middleware/error.middleware.js'

const accessTokenMaxAge = 15 * 60 * 1000
const refreshTokenMaxAge = 7 * 24 * 60 * 60 * 1000

export function createAccessToken(user: UserDocument): string {
  return jwt.sign({ sub: user._id.toString(), type: 'access' }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' })
}

export function createRefreshToken(user: UserDocument): string {
  return jwt.sign({ sub: user._id.toString(), type: 'refresh' }, env.JWT_REFRESH_SECRET, { expiresIn: '7d' })
}

export async function userFromRefreshToken(token: string) {
  const payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as { sub: string; type: 'refresh' }
  if (payload.type !== 'refresh') throw new AppError(401, 'Invalid refresh token')
  const user = await User.findById(payload.sub)
  if (!user || user.accountStatus !== 'active') throw new AppError(401, 'Authentication required')
  return user
}

export function sanitizeUser(user: UserDocument) {
  return { id: user._id.toString(), name: user.name, email: user.email, phone: user.phone, role: user.role, addresses: user.addresses, accountStatus: user.accountStatus }
}

export async function registerUser(input: { name: string; email: string; password: string; phone?: string }) {
  const email = input.email.toLowerCase()
  const existing = await User.exists({ email })
  if (existing) throw new AppError(409, 'Unable to create account with those details')
  const password = await bcrypt.hash(input.password, 12)
  const user = await User.create({ ...input, email, password })
  return user
}

export async function loginUser(input: { email: string; password: string }) {
  const user = await User.findOne({ email: input.email.toLowerCase() }).select('+password')
  const valid = user ? await bcrypt.compare(input.password, user.password) : false
  if (!user || !valid || user.accountStatus !== 'active') throw new AppError(401, 'Invalid email or password')
  return user
}

export { accessTokenMaxAge, refreshTokenMaxAge }
