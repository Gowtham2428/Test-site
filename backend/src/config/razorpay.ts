import Razorpay from 'razorpay'
import { env } from './env.js'
import { AppError } from '../middleware/error.middleware.js'

export function getRazorpay(): Razorpay {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) throw new AppError(503, 'Razorpay is not configured')
  return new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET })
}
