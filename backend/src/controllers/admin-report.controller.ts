import type { RequestHandler } from 'express'
import { parseDateWindow } from '../services/admin-dashboard.service.js'
import {
  generateSalesCsv,
  generateOrdersCsv,
  generateProductsCsv,
  generateInventoryCsv,
  generateCustomersCsv,
  generateProfitCsv,
} from '../services/admin-reports.service.js'
import { Order } from '../models/Order.js'
import { recordAudit } from '../services/audit.service.js'

function sendCsv(response: Parameters<RequestHandler>[1], filename: string, content: string) {
  response.setHeader('Content-Type', 'text/csv; charset=utf-8')
  response.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  response.status(200).send(content)
}

export const getProfitAnalytics: RequestHandler = async (request, response, next) => {
  try {
    const range = String(request.query.range || '30d')
    const start = request.query.startDate ? String(request.query.startDate) : undefined
    const end = request.query.endDate ? String(request.query.endDate) : undefined
    const window = parseDateWindow(range, start, end)

    const orders = await Order.find({
      createdAt: { $gte: window.start, $lte: window.end },
      orderStatus: { $nin: ['Cancelled', 'Returned'] },
    }).lean()

    let grossSales = 0
    let totalDiscounts = 0
    let totalCogs = 0
    let totalShipping = 0

    for (const o of orders) {
      grossSales += o.subtotal || 0
      totalDiscounts += o.discount || 0
      totalShipping += o.shippingCharge || 0
      for (const item of o.items) {
        totalCogs += (item.costPrice ?? 0) * item.quantity
      }
    }

    const netSales = Math.max(0, grossSales - totalDiscounts)
    const grossProfit = Math.max(0, netSales - totalCogs)
    const grossProfitMargin = netSales > 0 ? Math.round((grossProfit / netSales) * 100) : 0

    response.json({
      success: true,
      data: {
        window: { start: window.start, end: window.end, label: window.label },
        ordersCount: orders.length,
        grossSales,
        discounts: totalDiscounts,
        shipping: totalShipping,
        netSales,
        cogs: totalCogs,
        grossProfit,
        grossProfitMargin,
      },
    })
  } catch (error) {
    next(error)
  }
}

export const exportReport: RequestHandler = async (request, response, next) => {
  try {
    const type = String(request.params.type || request.query.type || 'sales').toLowerCase()
    const range = String(request.query.range || '30d')
    const start = request.query.startDate ? String(request.query.startDate) : undefined
    const end = request.query.endDate ? String(request.query.endDate) : undefined
    const window = parseDateWindow(range, start, end)
    const dateStamp = new Date().toISOString().slice(0, 10)

    let csv = ''
    let filename = `mipri-${type}-${dateStamp}.csv`

    switch (type) {
      case 'orders':
        csv = await generateOrdersCsv(window)
        break
      case 'products':
        csv = await generateProductsCsv()
        break
      case 'inventory':
        csv = await generateInventoryCsv()
        break
      case 'customers':
        csv = await generateCustomersCsv()
        break
      case 'profit':
        csv = await generateProfitCsv(window)
        break
      case 'sales':
      default:
        csv = await generateSalesCsv(window)
        break
    }

    void recordAudit(request.user, {
      action: 'report.export',
      entityType: 'Report',
      entityId: type,
      summary: `Exported ${type} report (${window.label})`,
      metadata: { type, range: window.label },
    }, request.ip)

    sendCsv(response, filename, csv)
  } catch (error) {
    next(error)
  }
}
