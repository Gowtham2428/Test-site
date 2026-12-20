import { Schema, model } from 'mongoose'

export interface StoreSettingsFields {
  storeName: string
  supportEmail: string
  supportPhone?: string
  currency: string
  freeShippingThreshold: number
  shippingFee: number
  lowStockDefault: number
  orderNotes?: string
  maintenanceMessage?: string
  updatedBy?: string
  updatedAt: Date
  createdAt: Date
}

const storeSettingsSchema = new Schema<StoreSettingsFields>({
  storeName: { type: String, required: true, trim: true, maxlength: 120, default: 'Mipri Nature' },
  supportEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 200, default: 'hello@miprinature.in' },
  supportPhone: { type: String, trim: true, maxlength: 30 },
  currency: { type: String, trim: true, uppercase: true, maxlength: 3, default: 'INR' },
  freeShippingThreshold: { type: Number, min: 0, default: 999 },
  shippingFee: { type: Number, min: 0, default: 60 },
  lowStockDefault: { type: Number, min: 0, default: 5 },
  orderNotes: { type: String, trim: true, maxlength: 500 },
  maintenanceMessage: { type: String, trim: true, maxlength: 300 },
  updatedBy: { type: String, trim: true, maxlength: 120 },
}, { timestamps: true })

export const StoreSettings = model<StoreSettingsFields>('StoreSettings', storeSettingsSchema)
