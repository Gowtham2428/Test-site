import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { requireAuth } from '../middleware/auth.middleware.js'
import { requireAdmin } from '../middleware/admin.middleware.js'
import { imageUpload } from '../middleware/upload.middleware.js'
import { validateBody } from '../middleware/validate.middleware.js'
import { accountStatusSchema, couponStatusSchema, offerStatusSchema, categoryAdminSchema, couponAdminSchema, offerAdminSchema, productAdminSchema, stockAdjustmentSchema, stockSchema, storeSettingsSchema } from '../validators/admin.validators.js'

import { getAdminSettings, updateAdminSettings } from '../controllers/admin-settings.controller.js'

import { listAdminProducts, getAdminProduct, createAdminProduct, updateAdminProduct, duplicateAdminProduct, deleteAdminProduct, updateAdminStock } from '../controllers/admin-products.controller.js'
import { listAdminCustomers, getAdminCustomerDetails, updateCustomerStatus } from '../controllers/admin-customers.controller.js'
import { listInventory, adjustStock, listStockMovements } from '../controllers/admin-inventory.controller.js'
import { listAdminOffers, getAdminOffer, createAdminOffer, updateAdminOffer, deleteAdminOffer } from '../controllers/admin-offer.controller.js'
import { listAdminCategories, createAdminCategory, updateAdminCategory, deleteAdminCategory, listAdminCoupons, createAdminCoupon, updateAdminCoupon, deleteAdminCoupon, updateCouponStatus, updateOfferStatus, uploadAdminImages } from '../controllers/admin.controller.js'
import { getOverview, getSalesCharts, getTrafficCharts, getTopProducts, getRecentActivities } from '../controllers/admin-dashboard.controller.js'
import { getProfitAnalytics, exportReport } from '../controllers/admin-report.controller.js'
import { listAuditLogs } from '../controllers/admin-audit.controller.js'

export const adminManagementRouter = Router()
adminManagementRouter.use(requireAuth, requireAdmin)

// Sensitive admin operations get a tighter bucket than the global 300/15min limit.
const adminWriteLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, message: 'Too many admin requests; please slow down and try again shortly.' } })

// --- Dashboard ---
adminManagementRouter.get('/dashboard/overview', getOverview)
adminManagementRouter.get('/dashboard/sales', getSalesCharts)
adminManagementRouter.get('/dashboard/traffic', getTrafficCharts)
adminManagementRouter.get('/dashboard/top-products', getTopProducts)
adminManagementRouter.get('/dashboard/recent-activity', getRecentActivities)

// --- Products ---
adminManagementRouter.get('/products', listAdminProducts)
adminManagementRouter.get('/products/:productId', getAdminProduct)
adminManagementRouter.post('/products', adminWriteLimiter, validateBody(productAdminSchema), createAdminProduct)
adminManagementRouter.put('/products/:productId', adminWriteLimiter, validateBody(productAdminSchema.partial()), updateAdminProduct)
adminManagementRouter.post('/products/:productId/duplicate', adminWriteLimiter, duplicateAdminProduct)
adminManagementRouter.delete('/products/:productId', adminWriteLimiter, deleteAdminProduct)
adminManagementRouter.patch('/products/:productId/stock', adminWriteLimiter, validateBody(stockSchema), updateAdminStock)

// --- Inventory ---
adminManagementRouter.get('/inventory', listInventory)
adminManagementRouter.patch('/inventory/:productId', adminWriteLimiter, validateBody(stockAdjustmentSchema), adjustStock)
adminManagementRouter.get('/inventory/movements', listStockMovements)

// --- Offers ---
adminManagementRouter.get('/offers', listAdminOffers)
adminManagementRouter.get('/offers/:offerId', getAdminOffer)
adminManagementRouter.post('/offers', adminWriteLimiter, validateBody(offerAdminSchema), createAdminOffer)
adminManagementRouter.put('/offers/:offerId', adminWriteLimiter, validateBody(offerAdminSchema.partial()), updateAdminOffer)
adminManagementRouter.patch('/offers/:offerId/status', adminWriteLimiter, validateBody(offerStatusSchema), updateOfferStatus)
adminManagementRouter.delete('/offers/:offerId', adminWriteLimiter, deleteAdminOffer)

// --- Coupons ---
adminManagementRouter.get('/coupons', listAdminCoupons)
adminManagementRouter.post('/coupons', adminWriteLimiter, validateBody(couponAdminSchema), createAdminCoupon)
adminManagementRouter.put('/coupons/:couponId', adminWriteLimiter, validateBody(couponAdminSchema.partial()), updateAdminCoupon)
adminManagementRouter.patch('/coupons/:couponId/status', adminWriteLimiter, validateBody(couponStatusSchema), updateCouponStatus)
adminManagementRouter.delete('/coupons/:couponId', adminWriteLimiter, deleteAdminCoupon)

// --- Categories ---
adminManagementRouter.get('/categories', listAdminCategories)
adminManagementRouter.post('/categories', adminWriteLimiter, validateBody(categoryAdminSchema), createAdminCategory)
adminManagementRouter.put('/categories/:categoryId', adminWriteLimiter, validateBody(categoryAdminSchema.partial()), updateAdminCategory)
adminManagementRouter.delete('/categories/:categoryId', adminWriteLimiter, deleteAdminCategory)

// --- Customers ---
adminManagementRouter.get('/customers', listAdminCustomers)
adminManagementRouter.get('/customers/:userId', getAdminCustomerDetails)
adminManagementRouter.patch('/customers/:userId/status', validateBody(accountStatusSchema), updateCustomerStatus)

// --- Analytics ---
adminManagementRouter.get('/analytics/profit', getProfitAnalytics)

// --- Reports ---
adminManagementRouter.get('/reports/:type', exportReport)

// --- Audit Log ---
adminManagementRouter.get('/audit-logs', listAuditLogs)

// --- Store Settings ---
adminManagementRouter.get('/settings', getAdminSettings)
adminManagementRouter.put('/settings', adminWriteLimiter, validateBody(storeSettingsSchema), updateAdminSettings)

// --- Uploads ---
adminManagementRouter.post('/uploads/images', adminWriteLimiter, imageUpload.array('images', 8), uploadAdminImages)



