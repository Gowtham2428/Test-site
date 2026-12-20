import { Schema, model } from 'mongoose'

interface PaymentEventFields {
  eventId: string
  eventType: string
  receivedAt: Date
}

const paymentEventSchema = new Schema<PaymentEventFields>({
  eventId: { type: String, required: true, unique: true, index: true },
  eventType: { type: String, required: true },
  receivedAt: { type: Date, default: Date.now },
})

export const PaymentEvent = model<PaymentEventFields>('PaymentEvent', paymentEventSchema)
