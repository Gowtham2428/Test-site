import type { ErrorRequestHandler, RequestHandler } from 'express'

export class AppError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message)
    this.name = 'AppError'
  }
}

export const notFound: RequestHandler = (_request, _response, next) => {
  next(new AppError(404, 'Route not found'))
}

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  const statusCode = error instanceof AppError ? error.statusCode : 500
  const message = error instanceof AppError ? error.message : 'Internal server error'

  if (statusCode >= 500) console.error(error)

  response.status(statusCode).json({
    success: false,
    message,
  })
}
