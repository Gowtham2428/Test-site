import { Types } from 'mongoose'
import { AnalyticsEvent, type AnalyticsEventType } from '../models/AnalyticsEvent.js'
import { Visitor } from '../models/Visitor.js'
import { AppError } from '../middleware/error.middleware.js'

export type EventInput = {
  anonymousVisitorId: string
  sessionId: string
  eventType: AnalyticsEventType
  pagePath?: string
  productId?: string
  productSlug?: string
  value?: number
  quantity?: number
  referrer?: string
  source?: string
  device?: string
}

/** Events that count as the first hit of a browsing session. */
const SESSION_START_EVENTS: AnalyticsEventType[] = ['page_view', 'product_view']

/**
 * Record one analytics event and keep the visitor rollup in sync.
 * The visitor document is the cheap source of truth for new vs returning traffic.
 */
export async function recordEvent(input: EventInput): Promise<void> {
  if (!input.eventType || !input.sessionId || !input.anonymousVisitorId) throw new AppError(400, 'Analytics event is incomplete')

  const occurredAt = new Date()
  await Promise.all([
    AnalyticsEvent.create({
      anonymousVisitorId: input.anonymousVisitorId,
      sessionId: input.sessionId,
      eventType: input.eventType,
      pagePath: input.pagePath,
      productId: input.productId && Types.ObjectId.isValid(input.productId) ? new Types.ObjectId(input.productId) : undefined,
      productSlug: input.productSlug,
      value: input.value,
      quantity: input.quantity,
      referrer: input.referrer,
      source: input.source,
      device: input.device,
      occurredAt,
    }),
    touchVisitor({
      visitorId: input.anonymousVisitorId,
      eventType: input.eventType,
      referrer: input.referrer,
      landingPath: input.pagePath,
      device: input.device,
      now: occurredAt,
    }),
  ])
}

type VisitorTouch = {
  visitorId: string
  eventType: AnalyticsEventType
  referrer?: string
  landingPath?: string
  device?: string
  now: Date
}

/**
 * Upsert the visitor rollup. `sessionCount` only grows when the same browser
 * opens a new session, so a burst of events inside one visit is not double counted.
 */
async function touchVisitor({ visitorId, eventType, referrer, landingPath, device, now }: VisitorTouch): Promise<void> {
  const isPageView = eventType === 'page_view'
  const isSessionStart = SESSION_START_EVENTS.includes(eventType)

  const existing = await Visitor.findOne({ visitorId }).lean()
  if (!existing) {
    await Visitor.create({
      visitorId,
      firstSeenAt: now,
      lastSeenAt: now,
      sessionCount: 1,
      pageViewCount: isPageView ? 1 : 0,
      firstReferrer: referrer,
      firstLandingPath: landingPath,
      lastReferrer: referrer,
      device,
    })
    return
  }

  // A session "start" that arrives more than 30 minutes after the last touch is a new visit.
  const SESSION_GAP_MS = 30 * 60 * 1000
  const startedNewSession = isSessionStart && now.getTime() - new Date(existing.lastSeenAt).getTime() > SESSION_GAP_MS

  const updates: Record<string, unknown> = { lastSeenAt: now }
  if (startedNewSession) updates.sessionCount = existing.sessionCount + 1
  if (isPageView) updates.pageViewCount = existing.pageViewCount + 1
  if (referrer) updates.lastReferrer = referrer
  if (device) updates.device = device
  if (!existing.firstLandingPath && landingPath) updates.firstLandingPath = landingPath
  if (!existing.firstReferrer && referrer) updates.firstReferrer = referrer

  await Visitor.updateOne({ visitorId }, { $set: updates })
}

export async function eventAggregate(start: Date, end: Date): Promise<Record<string, number>> {
  const pipeline = [
    { $match: { occurredAt: { $gte: start, $lte: end } } },
    { $group: { _id: '$eventType', count: { $sum: 1 } } },
  ]
  const rows = await AnalyticsEvent.aggregate(pipeline)
  const totals: Record<string, number> = { page_view: 0, product_view: 0, add_to_cart: 0, checkout_start: 0, purchase: 0, search: 0 }
  for (const row of rows) totals[String(row._id)] = Number(row.count)
  return totals
}

export async function uniqueVisitors(start: Date, end: Date): Promise<{ total: number; newCount: number; returningCount: number }> {
  const visitors = await Visitor.find({ firstSeenAt: { $lte: end } }).select('visitorId firstSeenAt lastSeenAt sessionCount').lean()
  const newVisitors = visitors.filter((v: { firstSeenAt: Date; lastSeenAt: Date }) => new Date(v.firstSeenAt) >= start && new Date(v.firstSeenAt) <= end).length
  const total = visitors.filter((v: { firstSeenAt: Date; lastSeenAt: Date }) => new Date(v.lastSeenAt) >= start && new Date(v.lastSeenAt) <= end).length
  return { total, newCount: newVisitors, returningCount: Math.max(0, total - newVisitors) }
}
