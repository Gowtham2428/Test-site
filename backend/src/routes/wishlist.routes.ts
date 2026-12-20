import { Router } from 'express'
import { addWishlistItem, getWishlist, removeWishlistItem } from '../controllers/wishlist.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { validateBody } from '../middleware/validate.middleware.js'
import { productIdSchema } from '../validators/cart.validators.js'

export const wishlistRouter = Router()
wishlistRouter.use(requireAuth)
wishlistRouter.get('/', getWishlist)
wishlistRouter.post('/add', validateBody(productIdSchema), addWishlistItem)
wishlistRouter.delete('/remove/:productId', removeWishlistItem)
