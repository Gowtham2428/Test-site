import { Router } from 'express'
import { recordEvent } from '../services/analytics.service.js'
import { validateBody } from '../middleware/validate.middleware.js'
import { analyticsEventSchema } from '../validators/admin.validators.js'

export const analyticsRouter = Router()

analyticsRouter.post('/events', validateBody(analyticsEventSchema), async (req, res, next) => {
  try {
    await recordEvent(req.body)
    res.status(201).json({ success: true, message: 'Event recorded' })
  } catch (error) {
    next(error)
  }
})
