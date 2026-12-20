import type { RequestHandler } from 'express'
import { User } from '../models/User.js'
import { Order } from '../models/Order.js'
import { AppError } from '../middleware/error.middleware.js'
import { recordAudit } from '../services/audit.service.js'

export const listAdminCustomers: RequestHandler = async (request, response, next) => {
  try {
    const search = String(request.query.search || '').trim()
    const accountStatus = request.query.accountStatus ? String(request.query.accountStatus) : undefined
    const sort = String(request.query.sort || 'newest')

    const filter: Record<string, unknown> = { role: 'customer' }
    if (accountStatus === 'active' || accountStatus === 'suspended') filter.accountStatus = accountStatus
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
      ]
    }

    const sortOption: Record<string, 1 | -1> =
      sort === 'name' ? { name: 1 } : sort === 'oldest' ? { createdAt: 1 } : { createdAt: -1 }

    const users = await User.find(filter).select('-password').sort(sortOption).lean()
    const userIds = users.map((u) => u._id)

    const orderStats = await Order.aggregate([
      { $match: { user: { $in: userIds }, orderStatus: { $ne: 'Cancelled' } } },
      {
        $group: {
          _id: '$user',
          orderCount: { $sum: 1 },
          totalSpent: { $sum: '$totalAmount' },
          lastOrderDate: { $max: '$createdAt' },
        },
      },
    ])
    const statsMap = new Map(orderStats.map((s) => [s._id.toString(), s]))

    const customers = users.map((u) => {
      const s = statsMap.get(u._id.toString())
      return {
        ...u,
        totalOrders: s?.orderCount || 0,
        totalSpent: s?.totalSpent || 0,
        lastOrderDate: s?.lastOrderDate || null,
      }
    })

    response.json({ success: true, data: customers })
  } catch (error) {
    next(error)
  }
}

export const getAdminCustomerDetails: RequestHandler = async (request, response, next) => {
  try {
    const user = await User.findById(request.params.userId).select('-password').lean()
    if (!user) throw new AppError(404, 'Customer not found')

    const orders = await Order.find({ user: user._id }).sort({ createdAt: -1 }).lean()
    const totalSpent = orders.filter((o) => o.orderStatus !== 'Cancelled').reduce((s, o) => s + (o.totalAmount || 0), 0)

    response.json({
      success: true,
      data: {
        customer: user,
        orders,
        metrics: {
          totalOrders: orders.length,
          totalSpent,
          averageOrderValue: orders.length > 0 ? Math.round(totalSpent / orders.length) : 0,
        },
      },
    })
  } catch (error) {
    next(error)
  }
}

export const updateCustomerStatus: RequestHandler = async (request, response, next) => {
  try {
    const target = await User.findById(request.params.userId).select('role name email accountStatus').lean()
    if (!target) throw new AppError(404, 'Customer not found')

    // Admins can never modify other admin accounts (or their own) from here.
    if (target.role === 'admin') throw new AppError(403, 'Admin accounts are protected and cannot be modified from customer management')
    if (request.user?._id.toString() === target._id.toString()) throw new AppError(403, 'You cannot change your own account status')

    const user = await User.findByIdAndUpdate(request.params.userId, { accountStatus: request.body.accountStatus }, { new: true, runValidators: true }).select('-password').lean()
    if (!user) throw new AppError(404, 'Customer not found')

    void recordAudit(request.user, {
      action: 'customer.status',
      entityType: 'Customer',
      entityId: user._id.toString(),
      summary: `Updated account status for "${user.name}" to ${request.body.accountStatus}`,
      metadata: { previousStatus: target.accountStatus, newStatus: request.body.accountStatus },
    }, request.ip)
    response.json({ success: true, message: `Customer ${request.body.accountStatus === 'suspended' ? 'suspended' : 'activated'}`, data: user })
  } catch (error) {
    next(error)
  }
}
