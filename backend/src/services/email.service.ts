import nodemailer from 'nodemailer'
import { env } from '../config/env.js'

// Render free instances block standard SMTP ports. Brevo also supports STARTTLS on 2525.
const useAlternatePort = process.env.RENDER === 'true' &&
  env.SMTP_HOST === 'smtp-relay.brevo.com' && [25, 465, 587].includes(env.SMTP_PORT)
const port = useAlternatePort ? 2525 : env.SMTP_PORT
const transporter = env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS ? nodemailer.createTransport({
  host: env.SMTP_HOST, port, secure: port === 465,
  requireTLS: env.SMTP_HOST === 'smtp-relay.brevo.com' && port !== 465,
  connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 30000,
  auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
}) : null

async function sendEmail(to: string, subject: string, html: string) {
  if (!transporter || !env.EMAIL_FROM) { console.warn(`Email skipped; SMTP is not configured (${subject})`); return }
  try {
    await transporter.sendMail({ from: env.EMAIL_FROM, to, subject, html })
  } catch (error) {
    const { code, responseCode } = error as { code?: string; responseCode?: number }
    console.error('Email delivery failed', { host: env.SMTP_HOST, port, code, responseCode })
  }
}

export function sendWelcomeEmail(to: string, name: string) { return sendEmail(to, 'Welcome to Mipri Nature', `<p>Hello ${name},</p><p>Welcome to Mipri Nature. Your botanical rituals can begin here.</p>`) }
export function sendOrderConfirmation(to: string, orderNumber: string, totalAmount: number) { return sendEmail(to, `Order ${orderNumber} confirmed`, `<p>Your Mipri Nature order <strong>${orderNumber}</strong> has been received.</p><p>Total: ₹${totalAmount.toLocaleString('en-IN')}</p>`) }
export function sendPasswordResetEmail(to: string, token: string) { return sendEmail(to, 'Reset your Mipri Nature password', `<p>Use this password reset token in your account flow:</p><p><strong>${token}</strong></p><p>This token expires in one hour.</p>`) }
