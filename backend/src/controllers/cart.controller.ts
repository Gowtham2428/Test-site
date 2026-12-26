import type { RequestHandler } from 'express'
import { Types } from 'mongoose'
import { Cart } from '../models/Cart.js'
import { Product } from '../models/Product.js'
import { AppError } from '../middleware/error.middleware.js'

function userId(request: Parameters<RequestHandler>[0]): Types.ObjectId {
  if (!request.user) throw new AppError(401, 'Authentication required')
  return request.user._id
}

async function cartResponse(user: Types.ObjectId) {
  const cart = await Cart.findOne({ user }).populate('items.product', 'name slug images price originalPrice stock availableSizes variants').lean()
  const items = (cart?.items ?? []) as unknown as Array<{ product: any | null; variant?: string; quantity: number }>
  const validItems = items.filter((item) => item.product)
  const subtotal = validItems.reduce((sum, item) => sum + (item.product!.variants?.find((variant: any) => variant.name === item.variant)?.price ?? item.product!.price) * item.quantity, 0)
  return { cart: { id: cart?._id ?? null, items: validItems, itemCount: validItems.reduce((sum, item) => sum + item.quantity, 0), subtotal } }
}

async function findProduct(productId: string) {
  const lookup = Types.ObjectId.isValid(productId) ? { _id: productId } : { slug: productId }
  const product = await Product.findOne({ ...lookup, isActive: true })
  if (!product) throw new AppError(404, 'Product not found')
  return product
}

function selectedVariant(product: any, variantName?: string) {
  if (!variantName) return undefined
  const variant = product.variants?.find((item: any) => item.name === variantName)
  if (!variant) throw new AppError(400, 'This product quantity option is no longer available')
  return variant
}

export const getCart: RequestHandler = async (request, response, next) => {
  try { response.json({ success: true, data: await cartResponse(userId(request)) }) } catch (error) { next(error) }
}

export const addCartItem: RequestHandler = async (request, response, next) => {
  try {
    const user = userId(request)
    const product = await findProduct(request.body.productId)
    const quantity = request.body.quantity as number
    const variant = selectedVariant(product, request.body.variant)
    if ((variant?.stock ?? product.stock) < quantity) throw new AppError(409, 'Requested quantity is not available')
    const cart = await Cart.findOneAndUpdate({ user }, { $setOnInsert: { user, items: [] } }, { upsert: true, new: true })
    const item = cart.items.find((entry) => entry.product.toString() === product._id.toString() && entry.variant === request.body.variant)
    if (item) {
      if (item.quantity + quantity > (variant?.stock ?? product.stock)) throw new AppError(409, 'Requested quantity is not available')
      item.quantity += quantity
    } else cart.items.push({ product: product._id, variant: request.body.variant, quantity })
    await cart.save()
    response.status(201).json({ success: true, message: 'Item added to cart', data: await cartResponse(user) })
  } catch (error) { next(error) }
}

export const updateCartItem: RequestHandler = async (request, response, next) => {
  try {
    const user = userId(request)
    const productId = request.params.productId
    if (typeof productId !== 'string') throw new AppError(400, 'Invalid product id')
    const product = await findProduct(productId)
    const quantity = request.body.quantity as number
    const variant = selectedVariant(product, request.body.variant)
    if ((variant?.stock ?? product.stock) < quantity) throw new AppError(409, 'Requested quantity is not available')
    const cart = await Cart.findOne({ user })
    const item = cart?.items.find((entry) => entry.product.toString() === product._id.toString() && entry.variant === request.body.variant)
    if (!cart || !item) throw new AppError(404, 'Cart item not found')
    item.quantity = quantity
    await cart.save()
    response.json({ success: true, message: 'Cart updated', data: await cartResponse(user) })
  } catch (error) { next(error) }
}

export const removeCartItem: RequestHandler = async (request, response, next) => {
  try {
    const user = userId(request)
    const cart = await Cart.findOne({ user })
    if (!cart) throw new AppError(404, 'Cart item not found')
    const variant = typeof request.query.variant === 'string' ? request.query.variant : undefined
    cart.items = cart.items.filter((item) => item.product.toString() !== request.params.productId || (variant && item.variant !== variant))
    await cart.save()
    response.json({ success: true, message: 'Item removed from cart', data: await cartResponse(user) })
  } catch (error) { next(error) }
}

export const clearCart: RequestHandler = async (request, response, next) => {
  try {
    const user = userId(request)
    await Cart.findOneAndUpdate({ user }, { $set: { items: [] } }, { upsert: true })
    response.json({ success: true, message: 'Cart cleared', data: await cartResponse(user) })
  } catch (error) { next(error) }
}
