import { Router } from 'express'
import mongoose from 'mongoose'

export const healthRouter = Router()

healthRouter.get('/', (_request, response) => {
  const databaseState = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'

  response.json({
    success: true,
    message: 'Mipri Nature API is healthy',
    data: {
      service: 'mipri-nature-backend',
      database: databaseState,
      timestamp: new Date().toISOString(),
    },
  })
})
