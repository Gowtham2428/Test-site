import { Schema, model, type Types } from 'mongoose'

export type AuditAction =
  | 'product.create'
  | 'product.update'
  | 'product.delete'
  | 'product.duplicate'
  | 'product.status'
  | 'category.create'
  | 'category.update'
  | 'category.delete'
  | 'offer.create'
  | 'offer.update'
  | 'offer.delete'
  | 'inventory.adjust'
  | 'order.status'
  | 'order.refund'
  | 'customer.status'
  | 'coupon.create'
  | 'coupon.update'
  | 'coupon.delete'
  | 'offer.status'
  | 'coupon.status'
  | 'review.moderate'
  | 'settings.update'
  | 'report.export'

export interface AuditLogFields {
  actor?: Types.ObjectId
  actorName?: string
  actorEmail?: string
  action: AuditAction
  entityType: string
  entityId?: string
  summary: string
  metadata?: Record<string, unknown>
  ipAddress?: string
  createdAt: Date
  updatedAt: Date
}

const auditLogSchema = new Schema<AuditLogFields>({
  actor: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  actorName: { type: String, trim: true, maxlength: 120 },
  actorEmail: { type: String, trim: true, maxlength: 200 },
  action: { type: String, required: true, index: true },
  entityType: { type: String, required: true, trim: true, maxlength: 60, index: true },
  entityId: { type: String, trim: true, maxlength: 80, index: true },
  summary: { type: String, required: true, trim: true, maxlength: 400 },
  metadata: { type: Schema.Types.Mixed },
  ipAddress: { type: String, trim: true, maxlength: 60 },
}, { timestamps: true })

auditLogSchema.index({ createdAt: -1 })

export const AuditLog = model<AuditLogFields>('AuditLog', auditLogSchema)
