import { Router } from 'express'
import { cancelMyOrder, createOrder, getMyOrder, listMyOrders } from '../controllers/order.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { validateBody } from '../middleware/validate.middleware.js'
import { cancelOrderSchema, createOrderSchema } from '../validators/order.validators.js'

export const orderRouter = Router()
orderRouter.use(requireAuth)
orderRouter.post('/', validateBody(createOrderSchema), createOrder)
orderRouter.get('/my-orders', listMyOrders)
orderRouter.get('/:orderId', getMyOrder)
orderRouter.post('/:orderId/cancel', validateBody(cancelOrderSchema), cancelMyOrder)
