import { AuditLog, type AuditAction } from '../models/AuditLog.js'
import type { UserDocument } from '../models/User.js'

export interface AuditInput {
  action: AuditAction
  entityType: string
  entityId?: string
  summary: string
  metadata?: Record<string, unknown>
}

/**
 * Fire-and-forget audit trail. Never fails the request that triggered it.
 */
export async function recordAudit(actor: UserDocument | undefined, input: AuditInput, ipAddress?: string): Promise<void> {
  try {
    await AuditLog.create({
      actor: actor?._id,
      actorName: actor?.name,
      actorEmail: actor?.email,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
      metadata: input.metadata,
      ipAddress,
    })
  } catch (error) {
    console.error('Audit log write failed:', error)
  }
}
