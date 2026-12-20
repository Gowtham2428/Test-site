import { Router } from 'express'
import { getPublicStoreSettings } from '../controllers/admin-settings.controller.js'

export const settingsRouter = Router()
settingsRouter.get('/public', getPublicStoreSettings)
