import { Schema, model, type Types } from 'mongoose'

export type AnalyticsEventType =
  | 'page_view'
  | 'product_view'
  | 'add_to_cart'
  | 'checkout_start'
  | 'purchase'
  | 'search'

export interface AnalyticsEventFields {
  anonymousVisitorId: string
  sessionId: string
  eventType: AnalyticsEventType
  pagePath?: string
  productId?: Types.ObjectId
  productSlug?: string
  value?: number
  quantity?: number
  referrer?: string
  source?: string
  device?: string
  occurredAt: Date
}

const analyticsEventSchema = new Schema<AnalyticsEventFields>({
  anonymousVisitorId: { type: String, required: true, trim: true, index: true },
  sessionId: { type: String, required: true, trim: true, index: true },
  eventType: {
    type: String,
    required: true,
    enum: ['page_view', 'product_view', 'add_to_cart', 'checkout_start', 'purchase', 'search'],
    index: true,
  },
  pagePath: { type: String, trim: true, maxlength: 300 },
  productId: { type: Schema.Types.ObjectId, ref: 'Product', index: true },
  productSlug: { type: String, trim: true, maxlength: 200 },
  value: { type: Number, min: 0 },
  quantity: { type: Number, min: 0 },
  referrer: { type: String, trim: true, maxlength: 300 },
  source: { type: String, trim: true, maxlength: 80, index: true },
  device: { type: String, trim: true, maxlength: 20 },
  occurredAt: { type: Date, required: true, default: Date.now, index: true },
})

analyticsEventSchema.index({ eventType: 1, occurredAt: -1 })
analyticsEventSchema.index({ occurredAt: -1, eventType: 1, anonymousVisitorId: 1 })

export const AnalyticsEvent = model<AnalyticsEventFields>('AnalyticsEvent', analyticsEventSchema)
