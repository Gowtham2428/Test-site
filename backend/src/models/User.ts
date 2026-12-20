import { Schema, model, type HydratedDocument } from 'mongoose'

export type UserRole = 'customer' | 'admin'
export type AccountStatus = 'active' | 'suspended'

export interface UserAddress {
  label: string
  name: string
  line1: string
  line2?: string
  city: string
  state: string
  postalCode: string
  country: string
}

export interface UserFields {
  name: string
  email: string
  password: string
  phone?: string
  role: UserRole
  addresses: UserAddress[]
  accountStatus: AccountStatus
  resetPasswordTokenHash?: string
  resetPasswordExpiresAt?: Date
  createdAt: Date
  updatedAt: Date
}

export type UserDocument = HydratedDocument<UserFields>

const addressSchema = new Schema<UserAddress>({
  label: { type: String, required: true, trim: true, maxlength: 40 },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  line1: { type: String, required: true, trim: true, maxlength: 200 },
  line2: { type: String, trim: true, maxlength: 200 },
  city: { type: String, required: true, trim: true, maxlength: 80 },
  state: { type: String, required: true, trim: true, maxlength: 80 },
  postalCode: { type: String, required: true, trim: true, maxlength: 20 },
  country: { type: String, required: true, trim: true, default: 'India' },
}, { _id: true })

const userSchema = new Schema<UserFields>({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  password: { type: String, required: true, minlength: 8, select: false },
  phone: { type: String, trim: true, maxlength: 30 },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer', index: true },
  addresses: { type: [addressSchema], default: [] },
  accountStatus: { type: String, enum: ['active', 'suspended'], default: 'active', index: true },
  resetPasswordTokenHash: { type: String, select: false },
  resetPasswordExpiresAt: { type: Date, select: false },
}, { timestamps: true })

export const User = model<UserFields>('User', userSchema)
