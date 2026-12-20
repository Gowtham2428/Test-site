import { Router } from 'express'
import { createProductReview, deleteReview, listAdminReviews, listPendingReviews, listProductReviews, moderateReview } from '../controllers/review.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { requireAdmin } from '../middleware/admin.middleware.js'
import { validateBody } from '../middleware/validate.middleware.js'
import { createReviewSchema, reviewApprovalSchema } from '../validators/review.validators.js'

export const reviewRouter = Router()
reviewRouter.get('/product/:productId', listProductReviews)
reviewRouter.post('/product/:productId', requireAuth, validateBody(createReviewSchema), createProductReview)

// Admin-only moderation routes.
reviewRouter.get('/admin', requireAuth, requireAdmin, listAdminReviews)
reviewRouter.get('/admin/pending', requireAuth, requireAdmin, listPendingReviews)
reviewRouter.patch('/admin/:reviewId', requireAuth, requireAdmin, validateBody(reviewApprovalSchema), moderateReview)
reviewRouter.delete('/admin/:reviewId', requireAuth, requireAdmin, deleteReview)
