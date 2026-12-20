import type { RequestHandler } from 'express'
import { Types } from 'mongoose'
import { Product } from '../models/Product.js'
import { StockMovement } from '../models/StockMovement.js'
import { Order } from '../models/Order.js'
import { AppError } from '../middleware/error.middleware.js'
import { recordAudit } from '../services/audit.service.js'

export const listInventory: RequestHandler = async (request, response, next) => {
  try {
    const search = String(request.query.search || '').trim()
    const status = String(request.query.status || 'all') // 'all', 'in-stock', 'low-stock', 'out-of-stock'

    const filter: Record<string, unknown> = { isActive: true }
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } },
      ]
    }
    if (status === 'out-of-stock') filter.stock = 0
    else if (status === 'low-stock') {
      filter.stock = { $gt: 0 }
      filter.$expr = { $lte: ['$stock', '$lowStockThreshold'] }
    } else if (status === 'in-stock') {
      filter.$expr = { $gt: ['$stock', '$lowStockThreshold'] }
    }

    const products = await Product.find(filter)
      .populate('category', 'name')
      .sort({ stock: 1, name: 1 })
      .lean()

    // Calculate units sold per product from non-cancelled orders
    const salesAgg = await Order.aggregate([
      { $match: { orderStatus: { $nin: ['Cancelled', 'Returned'] } } },
      { $unwind: '$items' },
      { $group: { _id: '$items.product', totalUnitsSold: { $sum: '$items.quantity' } } },
    ])
    const salesMap = new Map(salesAgg.map((s) => [s._id?.toString(), s.totalUnitsSold]))

    const latestMovements = await StockMovement.aggregate([
      { $sort: { createdAt: -1 } },
      { $group: { _id: '$product', movement: { $first: '$$ROOT' } } },
    ])
    const latestMap = new Map(latestMovements.map((m) => [m._id.toString(), m.movement]))

    const inventoryList = products.map((p) => {
      const unitsSold = salesMap.get(p._id.toString()) || 0
      const stockStatus = p.stock === 0 ? 'Out of Stock' : p.stock <= (p.lowStockThreshold || 5) ? 'Low Stock' : 'In Stock'
      const cost = p.costPrice || 0
      const valuationCost = cost * p.stock
      const valuationRetail = p.price * p.stock

      return {
        _id: p._id,
        name: p.name,
        slug: p.slug,
        sku: p.sku,
        images: p.images,
        category: p.category,
        productType: p.productType,
        stock: p.stock,
        lowStockThreshold: p.lowStockThreshold || 5,
        stockStatus,
        costPrice: cost,
        price: p.price,
        unitsSold,
        valuationCost,
        valuationRetail,
        lastAdjustment: latestMap.get(p._id.toString()) || null,
      }
    })

    response.json({ success: true, data: inventoryList })
  } catch (error) {
    next(error)
  }
}

export const adjustStock: RequestHandler = async (request, response, next) => {
  try {
    const { productId } = request.params
    const { adjustmentType, quantity, reason, notes } = request.body

    const product = await Product.findById(productId)
    if (!product) throw new AppError(404, 'Product not found')

    const previousStock = product.stock
    let newStock = previousStock

    if (adjustmentType === 'set') {
      newStock = quantity
    } else if (adjustmentType === 'add') {
      newStock = previousStock + quantity
    } else if (adjustmentType === 'subtract') {
      if (previousStock - quantity < 0) {
        throw new AppError(400, `Cannot subtract ${quantity} from current stock of ${previousStock}; negative stock is not allowed`)
      }
      newStock = previousStock - quantity
    }

    product.stock = newStock
    await product.save()

    const movement = await StockMovement.create({
      product: product._id,
      productName: product.name,
      sku: product.sku,
      movementType: adjustmentType === 'add' ? 'restock' : 'adjustment',
      quantity: Math.abs(newStock - previousStock),
      previousStock,
      newStock,
      reason,
      notes,
      performedBy: request.user?._id,
      performedByName: request.user?.name || 'Admin',
    })

    void recordAudit(request.user, {
      action: 'inventory.adjust',
      entityType: 'Product',
      entityId: product._id.toString(),
      summary: `Stock adjusted for ${product.name} from ${previousStock} to ${newStock} (${adjustmentType}: ${quantity})`,
      metadata: { previousStock, newStock, reason, notes, adjustmentType },
    }, request.ip)

    response.json({
      success: true,
      message: 'Stock updated successfully',
      data: { product, movement },
    })
  } catch (error) {
    next(error)
  }
}

export const listStockMovements: RequestHandler = async (request, response, next) => {
  try {
    const productId = request.query.productId ? String(request.query.productId) : undefined
    const movementType = request.query.movementType ? String(request.query.movementType) : undefined
    const page = Math.max(1, Number(request.query.page || 1))
    const limit = Math.min(50, Math.max(1, Number(request.query.limit || 20)))

    const filter: Record<string, unknown> = {}
    if (productId && Types.ObjectId.isValid(productId)) filter.product = new Types.ObjectId(productId)
    if (movementType) filter.movementType = movementType

    const [total, movements] = await Promise.all([
      StockMovement.countDocuments(filter),
      StockMovement.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ])

    response.json({
      success: true,
      data: movements,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    next(error)
  }
}
