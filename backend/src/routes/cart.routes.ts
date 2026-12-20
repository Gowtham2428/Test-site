import { Router } from 'express'
import { addCartItem, clearCart, getCart, removeCartItem, updateCartItem } from '../controllers/cart.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { validateBody } from '../middleware/validate.middleware.js'
import { addCartItemSchema, updateCartItemSchema } from '../validators/cart.validators.js'

export const cartRouter = Router()
cartRouter.use(requireAuth)
cartRouter.get('/', getCart)
cartRouter.post('/add', validateBody(addCartItemSchema), addCartItem)
cartRouter.put('/update/:productId', validateBody(updateCartItemSchema), updateCartItem)
cartRouter.delete('/remove/:productId', removeCartItem)
cartRouter.delete('/clear', clearCart)
