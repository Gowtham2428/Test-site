import { Router } from 'express'
import { getAdminOrder, listAdminOrders, refundAdminOrder, updateAdminOrder } from '../controllers/order.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { requireAdmin } from '../middleware/admin.middleware.js'
import { validateBody } from '../middleware/validate.middleware.js'
import { refundOrderSchema, updateOrderStatusSchema } from '../validators/order.validators.js'

export const adminRouter = Router()
adminRouter.use(requireAuth, requireAdmin)
adminRouter.get('/orders', listAdminOrders)
adminRouter.get('/orders/:orderId', getAdminOrder)
adminRouter.put('/orders/:orderId/status', validateBody(updateOrderStatusSchema), updateAdminOrder)
adminRouter.post('/orders/:orderId/refund', validateBody(refundOrderSchema), refundAdminOrder)
