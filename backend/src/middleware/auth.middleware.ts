import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { User } from '../models/User.js'
import { AppError } from './error.middleware.js'

type AccessTokenPayload = { sub: string; type: 'access' }

export const requireAuth: RequestHandler = async (request, _response, next) => {
  try {
    const token = request.cookies?.mipri_access_token as string | undefined
    if (!token) throw new AppError(401, 'Authentication required')

    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload
    if (payload.type !== 'access') throw new AppError(401, 'Invalid authentication token')

    const user = await User.findById(payload.sub)
    if (!user || user.accountStatus !== 'active') throw new AppError(401, 'Authentication required')
    request.user = user
    next()
  } catch (error) {
    next(error instanceof jwt.JsonWebTokenError ? new AppError(401, 'Authentication required') : error)
  }
}
