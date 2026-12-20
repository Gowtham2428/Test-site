import type { RequestHandler } from 'express'
import { Category } from '../models/Category.js'

export const listCategories: RequestHandler = async (_request, response, next) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({ displayOrder: 1, name: 1 }).lean()
    response.json({ success: true, message: 'Categories retrieved successfully', data: categories })
  } catch (error) { next(error) }
}
