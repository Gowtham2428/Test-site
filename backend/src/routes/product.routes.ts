import { Router } from 'express'
import { bestsellerProducts, featuredProducts, getProduct, listProducts, newProducts } from '../controllers/product.controller.js'

export const productRouter = Router()
productRouter.get('/', listProducts)
productRouter.get('/featured', featuredProducts)
productRouter.get('/bestsellers', bestsellerProducts)
productRouter.get('/new-arrivals', newProducts)
productRouter.get('/:slug', getProduct)
