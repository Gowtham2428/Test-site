import { Schema, model, type Types } from 'mongoose'

export interface CartItemFields {
  product: Types.ObjectId
  variant?: string
  quantity: number
}

export interface CartFields {
  user: Types.ObjectId
  items: CartItemFields[]
}

const cartItemSchema = new Schema<CartItemFields>({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  variant: { type: String, trim: true },
  quantity: { type: Number, required: true, min: 1 },
}, { _id: true })

const cartSchema = new Schema<CartFields>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  items: { type: [cartItemSchema], default: [] },
}, { timestamps: true })

export const Cart = model<CartFields>('Cart', cartSchema)
