import { backendConfigured } from './api'

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/$/, '')

type AnalyticsEventType = 'page_view' | 'product_view' | 'add_to_cart' | 'checkout_start' | 'purchase' | 'search'

function getOrCreateKey(key: string): string {
  let value = localStorage.getItem(key)
  if (!value) {
    value = crypto.randomUUID().replace(/-/g, '')
    localStorage.setItem(key, value)
  }
  return value
}

function getSessionId(): string {
  const SESSION_DURATION = 30 * 60 * 1000
  const last = Number(localStorage.getItem('mn_last_seen') || 0)
  const now = Date.now()
  if (now - last > SESSION_DURATION) {
    localStorage.removeItem('mn_session_id')
  }
  let sessionId = localStorage.getItem('mn_session_id')
  if (!sessionId) {
    sessionId = `s_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`
    localStorage.setItem('mn_session_id', sessionId)
  }
  localStorage.setItem('mn_last_seen', String(now))
  return sessionId
}

export function getVisitorId(): string {
  return getOrCreateKey('mn_visitor_id')
}

export function trackEvent(
  eventType: AnalyticsEventType,
  data: Partial<{ pagePath: string; productId: string; productSlug: string; value: number; quantity: number; referrer: string; source: string; device: string }> = {},
): void {
  if (!backendConfigured) return

  const payload = {
    anonymousVisitorId: getVisitorId(),
    sessionId: getSessionId(),
    eventType,
    pagePath: data.pagePath ?? window.location.pathname,
    productId: data.productId,
    productSlug: data.productSlug,
    value: data.value,
    quantity: data.quantity,
    referrer: data.referrer ?? document.referrer,
    source: data.source,
    device: data.device ?? (navigator.userAgent.includes('Mobile') ? 'mobile' : 'desktop'),
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 4000)

  fetch(`${API_BASE_URL}/analytics/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
    signal: controller.signal,
  }).catch(() => { /* silent failure — analytics should not break the app */ }).finally(() => clearTimeout(timeout))
}

export function trackPageView(path?: string): void {
  trackEvent('page_view', { pagePath: path ?? window.location.pathname })
}

export function trackProductView(productId?: string, productSlug?: string): void {
  trackEvent('product_view', { productId, productSlug, referrer: document.referrer })
}

export function trackSearch(query: string): void {
  trackEvent('search', { pagePath: `/search?q=${encodeURIComponent(query)}`, value: 0 })
}
