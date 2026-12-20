import { StoreSettings, type StoreSettingsFields } from '../models/StoreSettings.js'

/**
 * Store settings live in a single document. Read merges the stored values over
 * defaults so a fresh database still returns a complete, valid object.
 */
export const DEFAULT_SETTINGS = {
  storeName: 'Mipri Nature',
  supportEmail: 'hello@miprinature.in',
  supportPhone: '',
  currency: 'INR',
  freeShippingThreshold: 999,
  shippingFee: 60,
  lowStockDefault: 5,
  orderNotes: '',
  maintenanceMessage: '',
}

export async function getStoreSettings(): Promise<typeof DEFAULT_SETTINGS & { updatedAt?: Date; updatedBy?: string }> {
  const doc = await StoreSettings.findOne().lean()
  if (!doc) return { ...DEFAULT_SETTINGS }
  return {
    storeName: doc.storeName ?? DEFAULT_SETTINGS.storeName,
    supportEmail: doc.supportEmail ?? DEFAULT_SETTINGS.supportEmail,
    supportPhone: doc.supportPhone ?? '',
    currency: doc.currency ?? DEFAULT_SETTINGS.currency,
    freeShippingThreshold: doc.freeShippingThreshold ?? DEFAULT_SETTINGS.freeShippingThreshold,
    shippingFee: doc.shippingFee ?? DEFAULT_SETTINGS.shippingFee,
    lowStockDefault: doc.lowStockDefault ?? DEFAULT_SETTINGS.lowStockDefault,
    orderNotes: doc.orderNotes ?? '',
    maintenanceMessage: doc.maintenanceMessage ?? '',
    updatedAt: doc.updatedAt,
    updatedBy: doc.updatedBy,
  }
}

export async function saveStoreSettings(input: Partial<StoreSettingsFields>, actorName?: string) {
  const update: Record<string, unknown> = { updatedBy: actorName || 'Admin' }
  for (const key of ['storeName', 'supportEmail', 'supportPhone', 'currency', 'freeShippingThreshold', 'shippingFee', 'lowStockDefault', 'orderNotes', 'maintenanceMessage'] as const) {
    if (input[key] !== undefined) update[key] = input[key]
  }
  const doc = await StoreSettings.findOneAndUpdate({}, { $set: update }, { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }).lean()
  return doc
}

/** Only non-sensitive fields are ever exposed publicly. */
export async function getPublicSettings() {
  const s = await getStoreSettings()
  return {
    storeName: s.storeName,
    supportEmail: s.supportEmail,
    supportPhone: s.supportPhone || '',
    currency: s.currency,
    freeShippingThreshold: s.freeShippingThreshold,
    shippingFee: s.shippingFee,
  }
}
