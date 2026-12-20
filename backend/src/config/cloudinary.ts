import { v2 as cloudinary } from 'cloudinary'
import { env } from './env.js'
import { AppError } from '../middleware/error.middleware.js'

export function getCloudinary() {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) throw new AppError(503, 'Cloudinary is not configured')
  cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true })
  return cloudinary
}
