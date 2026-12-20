import type { RequestHandler } from 'express'
import { AppError } from './error.middleware.js'

export const requireAdmin: RequestHandler = (request, _response, next) => {
  if (!request.user || request.user.role !== 'admin') {
    next(new AppError(403, 'Admin access required'))
    return
  }
  next()
}
