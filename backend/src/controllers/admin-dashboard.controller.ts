import type { RequestHandler } from 'express'
import {
  parseDateWindow,
  getDashboardOverview,
  getSalesTimeseries,
  getTrafficTimeseries,
  getTopSellingProducts,
  getRevenueByCategory,
  getRecentActivity,
} from '../services/admin-dashboard.service.js'

export const getOverview: RequestHandler = async (request, response, next) => {
  try {
    const range = String(request.query.range || '30d')
    const start = request.query.startDate ? String(request.query.startDate) : undefined
    const end = request.query.endDate ? String(request.query.endDate) : undefined
    const window = parseDateWindow(range, start, end)
    const data = await getDashboardOverview(window)
    response.json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const getSalesCharts: RequestHandler = async (request, response, next) => {
  try {
    const range = String(request.query.range || '30d')
    const start = request.query.startDate ? String(request.query.startDate) : undefined
    const end = request.query.endDate ? String(request.query.endDate) : undefined
    const window = parseDateWindow(range, start, end)
    const [sales, categories] = await Promise.all([
      getSalesTimeseries(window),
      getRevenueByCategory(window),
    ])
    response.json({ success: true, data: { ...sales, revenueByCategory: categories } })
  } catch (error) {
    next(error)
  }
}

export const getTrafficCharts: RequestHandler = async (request, response, next) => {
  try {
    const range = String(request.query.range || '30d')
    const start = request.query.startDate ? String(request.query.startDate) : undefined
    const end = request.query.endDate ? String(request.query.endDate) : undefined
    const window = parseDateWindow(range, start, end)
    const data = await getTrafficTimeseries(window)
    response.json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const getTopProducts: RequestHandler = async (request, response, next) => {
  try {
    const range = String(request.query.range || '30d')
    const start = request.query.startDate ? String(request.query.startDate) : undefined
    const end = request.query.endDate ? String(request.query.endDate) : undefined
    const limit = request.query.limit ? Number(request.query.limit) : 10
    const window = parseDateWindow(range, start, end)
    const data = await getTopSellingProducts(window, limit)
    response.json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const getRecentActivities: RequestHandler = async (_request, response, next) => {
  try {
    const data = await getRecentActivity()
    response.json({ success: true, data })
  } catch (error) {
    next(error)
  }
}
