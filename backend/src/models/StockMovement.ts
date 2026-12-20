import { Schema, model, type Types } from 'mongoose'

export type StockMovementType = 'restock' | 'adjustment' | 'sale' | 'cancellation' | 'refund' | 'return' | 'initial'

export interface StockMovementFields {
  product: Types.ObjectId
  productName: string
  sku: string
  movementType: StockMovementType
  quantity: number
  previousStock: number
  newStock: number
  reason?: string
  notes?: string
  orderId?: Types.ObjectId
  performedBy?: Types.ObjectId
  performedByName?: string
  createdAt: Date
  updatedAt: Date
}

const stockMovementSchema = new Schema<StockMovementFields>({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  productName: { type: String, required: true, trim: true },
  sku: { type: String, required: true, trim: true },
  movementType: {
    type: String,
    required: true,
    enum: ['restock', 'adjustment', 'sale', 'cancellation', 'refund', 'return', 'initial'],
    index: true,
  },
  quantity: { type: Number, required: true, min: 0 },
  previousStock: { type: Number, required: true, min: 0 },
  newStock: { type: Number, required: true, min: 0 },
  reason: { type: String, trim: true, maxlength: 300 },
  notes: { type: String, trim: true, maxlength: 500 },
  orderId: { type: Schema.Types.ObjectId, ref: 'Order', index: true },
  performedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  performedByName: { type: String, trim: true, maxlength: 120 },
}, { timestamps: true })

stockMovementSchema.index({ createdAt: -1 })
stockMovementSchema.index({ product: 1, createdAt: -1 })

export const StockMovement = model<StockMovementFields>('StockMovement', stockMovementSchema)
