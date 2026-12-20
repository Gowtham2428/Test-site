import type { RequestHandler } from 'express'
import { getStoreSettings, saveStoreSettings, getPublicSettings } from '../services/settings.service.js'
import { recordAudit } from '../services/audit.service.js'

export const getAdminSettings: RequestHandler = async (_request, response, next) => {
  try {
    // Only operational settings are returned. Secrets (SMTP password, Cloudinary
    // API secret, DB URI, JWT/Razorpay secrets) are never serialized to the client.
    const settings = await getStoreSettings()
    response.json({
      success: true,
      data: settings,
      integrations: [
        { name: 'Razorpay payments', configured: Boolean(process.env.RAZORPAY_KEY_ID), detail: 'Enable online payments at checkout' },
        { name: 'Cloudinary media', configured: Boolean(process.env.CLOUDINARY_CLOUD_NAME), detail: 'Product image uploads' },
        { name: 'Email notifications (SMTP)', configured: Boolean(process.env.SMTP_HOST), detail: 'Welcome & order emails' },
      ],
    })
  } catch (error) { next(error) }
}

export const updateAdminSettings: RequestHandler = async (request, response, next) => {
  try {
    await saveStoreSettings(request.body, request.user?.name)
    const settings = await getStoreSettings()
    void recordAudit(request.user, {
      action: 'settings.update',
      entityType: 'Settings',
      summary: 'Updated store settings',
      metadata: { keys: Object.keys(request.body) },
    }, request.ip)
    response.json({ success: true, message: 'Store settings saved', data: settings })
  } catch (error) { next(error) }
}

export const getPublicStoreSettings: RequestHandler = async (_request, response, next) => {
  try {
    response.json({ success: true, data: await getPublicSettings() })
  } catch (error) { next(error) }
}
