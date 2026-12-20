import { Router } from 'express'
import { createPaymentOrder, paymentWebhook, verifyPayment } from '../controllers/payment.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { validateBody } from '../middleware/validate.middleware.js'
import { paymentOrderSchema, paymentVerificationSchema } from '../validators/payment.validators.js'

export const paymentRouter = Router()
paymentRouter.post('/webhook', paymentWebhook)
paymentRouter.use(requireAuth)
paymentRouter.post('/create-order', validateBody(paymentOrderSchema), createPaymentOrder)
paymentRouter.post('/verify', validateBody(paymentVerificationSchema), verifyPayment)
