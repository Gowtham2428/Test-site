import { Schema, model } from 'mongoose'

export interface VisitorFields {
  visitorId: string
  firstSeenAt: Date
  lastSeenAt: Date
  sessionCount: number
  pageViewCount: number
  firstReferrer?: string
  firstLandingPath?: string
  lastReferrer?: string
  device?: string
}

/**
 * One document per anonymous browser identifier.
 * `firstSeenAt` is what lets us separate new visitors from returning visitors
 * without scanning the whole event collection.
 */
const visitorSchema = new Schema<VisitorFields>({
  visitorId: { type: String, required: true, unique: true, trim: true, index: true },
  firstSeenAt: { type: Date, required: true, default: Date.now, index: true },
  lastSeenAt: { type: Date, required: true, default: Date.now, index: true },
  sessionCount: { type: Number, min: 0, default: 1 },
  pageViewCount: { type: Number, min: 0, default: 0 },
  firstReferrer: { type: String, trim: true, maxlength: 300 },
  firstLandingPath: { type: String, trim: true, maxlength: 300 },
  lastReferrer: { type: String, trim: true, maxlength: 300 },
  device: { type: String, trim: true, maxlength: 20 },
}, { timestamps: true })

visitorSchema.index({ lastSeenAt: -1 })

export const Visitor = model<VisitorFields>('Visitor', visitorSchema)
