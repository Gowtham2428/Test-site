import type { RequestHandler } from 'express'
import { AuditLog } from '../models/AuditLog.js'

export const listAuditLogs: RequestHandler = async (request, response, next) => {
  try {
    const page = Math.max(1, Number(request.query.page || 1))
    const limit = Math.min(50, Math.max(1, Number(request.query.limit || 20)))
    const action = request.query.action ? String(request.query.action) : undefined

    const filter: Record<string, unknown> = {}
    if (action) filter.action = action

    const [total, logs] = await Promise.all([
      AuditLog.countDocuments(filter),
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ])

    response.json({
      success: true,
      data: logs,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    next(error)
  }
}
