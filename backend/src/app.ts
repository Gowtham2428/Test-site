import express from 'express'
import cors, { type CorsOptions } from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import cookieParser from 'cookie-parser'
import { env } from './config/env.js'
import { errorHandler, notFound } from './middleware/error.middleware.js'
import { healthRouter } from './routes/health.routes.js'
import { authRouter } from './routes/auth.routes.js'
import { categoryRouter } from './routes/category.routes.js'
import { productRouter } from './routes/product.routes.js'
import { cartRouter } from './routes/cart.routes.js'
import { wishlistRouter } from './routes/wishlist.routes.js'
import { orderRouter } from './routes/order.routes.js'
import { adminRouter } from './routes/admin.routes.js'
import { paymentRouter } from './routes/payment.routes.js'
import { adminManagementRouter } from './routes/admin-management.routes.js'
import { reviewRouter } from './routes/review.routes.js'
import { analyticsRouter } from './routes/analytics.routes.js'
import { settingsRouter } from './routes/settings.routes.js'

export const app = express()

app.disable('x-powered-by')
// Render terminates TLS at its proxy and forwards the client IP in
// X-Forwarded-For. Trust the first proxy hop so express-rate-limit can
// identify clients correctly without triggering ERR_ERL_UNEXPECTED_X_FORWARDED_FOR.
app.set('trust proxy', 1)
app.use(helmet())
const allowedOrigins = [env.FRONTEND_URL,"https://test-site-seven-topaz.vercel.app", ...(env.FRONTEND_URLS?.split(',') ?? [])]
  .map((origin) => origin.trim())
  .filter(Boolean)
const corsOptions: CorsOptions = {
  origin: (requestOrigin, callback) => {
    if (!requestOrigin || allowedOrigins.includes(requestOrigin)) {
      callback(null, true)
      return
    }
    callback(new Error('CORS origin not allowed: ' + requestOrigin))
  },
  credentials: true,
  methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  optionsSuccessStatus: 204,
  maxAge: 86400,
}
app.use(cors(corsOptions))
app.use(express.json({ limit: '1mb', verify: (request, _response, buffer) => { (request as typeof request & { rawBody?: Buffer }).rawBody = buffer } }))
app.use(express.urlencoded({ extended: true, limit: '1mb' }))
app.use(cookieParser())
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }))

app.get('/', (_request, response) => {
  response.json({ success: true, message: 'Mipri Nature API' })
})

app.use('/api/health', healthRouter)
app.use('/api/auth', authRouter)
app.use('/api/categories', categoryRouter)
app.use('/api/products', productRouter)
app.use('/api/cart', cartRouter)
app.use('/api/wishlist', wishlistRouter)
app.use('/api/orders', orderRouter)
app.use('/api/admin', adminRouter)
app.use('/api/admin', adminManagementRouter)
app.use('/api/reviews', reviewRouter)
app.use('/api/payments', paymentRouter)
app.use('/api/analytics', analyticsRouter)
app.use('/api/settings', settingsRouter)
app.use(notFound)
app.use(errorHandler)
