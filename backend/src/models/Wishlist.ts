import { Schema, model, type Types } from 'mongoose'

export interface WishlistFields {
  user: Types.ObjectId
  products: Types.ObjectId[]
}

const wishlistSchema = new Schema<WishlistFields>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  products: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
}, { timestamps: true })

export const Wishlist = model<WishlistFields>('Wishlist', wishlistSchema)
