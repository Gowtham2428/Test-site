import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Save, RotateCcw, Lock, CheckCircle2, Circle } from 'lucide-react'
import { api } from '../../lib/api'
import { Spinner } from '../components/Primitives'

type Settings = {
  storeName: string
  supportEmail: string
  supportPhone: string
  currency: string
  freeShippingThreshold: number
  shippingFee: number
  lowStockDefault: number
  orderNotes: string
  maintenanceMessage: string
}

type Integration = { name: string; configured: boolean; detail: string }

const EMPTY: Settings = {
  storeName: '', supportEmail: '', supportPhone: '', currency: 'INR',
  freeShippingThreshold: 0, shippingFee: 0, lowStockDefault: 5, orderNotes: '', maintenanceMessage: '',
}

function normalize(input: any): Settings {
  return {
    storeName: input?.storeName ?? '',
    supportEmail: input?.supportEmail ?? '',
    supportPhone: input?.supportPhone ?? '',
    currency: input?.currency ?? 'INR',
    freeShippingThreshold: Number(input?.freeShippingThreshold ?? 0),
    shippingFee: Number(input?.shippingFee ?? 0),
    lowStockDefault: Number(input?.lowStockDefault ?? 5),
    orderNotes: input?.orderNotes ?? '',
    maintenanceMessage: input?.maintenanceMessage ?? '',
  }
}

function validate(values: Settings): Record<string, string> {
  const errors: Record<string, string> = {}
  if (values.storeName.trim().length < 2) errors.storeName = 'Store name must be at least 2 characters.'
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.supportEmail.trim())) errors.supportEmail = 'Enter a valid support email.'
  if (!/^[A-Za-z]{3}$/.test(values.currency.trim())) errors.currency = 'Use a 3-letter currency code, e.g. INR.'
  if (values.freeShippingThreshold < 0) errors.freeShippingThreshold = 'Cannot be negative.'
  if (values.shippingFee < 0) errors.shippingFee = 'Cannot be negative.'
  if (!Number.isInteger(values.lowStockDefault) || values.lowStockDefault < 0) errors.lowStockDefault = 'Enter a whole number, 0 or more.'
  return errors
}

export default function SettingsPage() {
  const [values, setValues] = useState<Settings>(EMPTY)
  const [original, setOriginal] = useState<Settings>(EMPTY)
  const [integrations, setIntegrations] = useState<Integration[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const load = () => {
    setLoading(true)
    setError('')
    api.admin.settings()
      .then((r) => {
        const next = normalize(r.data)
        setValues(next)
        setOriginal(next)
        setIntegrations((r as any).integrations || [])
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load store settings'))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }))
    if (fieldErrors[key]) setFieldErrors((prev) => { const n = { ...prev }; delete n[key]; return n })
  }

  const dirty = JSON.stringify(values) !== JSON.stringify(original)

  const save = async () => {
    if (saving) return
    const errors = validate(values)
    setFieldErrors(errors)
    if (Object.keys(errors).length) { toast.error('Please fix the highlighted fields.'); return }
    setSaving(true)
    try {
      const r = await api.admin.updateSettings(values)
      const next = normalize(r.data)
      setValues(next)
      setOriginal(next)
      toast.success('Store settings saved')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save settings')
    } finally {
      setSaving(false)
    }
  }

  const reset = () => {
    setValues(original)
    setFieldErrors({})
    toast.info('Changes discarded')
  }

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 26, color: '#244D3B', margin: '0 0 4px' }}>Store Settings</h1>
        <p style={{ color: '#8a9088', fontSize: 13, margin: 0 }}>Operational preferences for your storefront and checkout</p>
      </div>

      {loading ? <Spinner /> : error ? (
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 40, textAlign: 'center', color: '#8B2F2F', fontSize: 13 }}>
          {error}
          <div style={{ marginTop: 12 }}><button onClick={load} style={chipBtn}>Try again</button></div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 20, alignItems: 'start' }}>
          <div style={sectionStyle}>
            <h3 style={sectionTitle}>Store information</h3>
            <Field label="Store name" error={fieldErrors.storeName}>
              <input value={values.storeName} onChange={(e) => set('storeName', e.target.value)} style={inputStyle} />
            </Field>
            <Field label="Support email" error={fieldErrors.supportEmail}>
              <input type="email" value={values.supportEmail} onChange={(e) => set('supportEmail', e.target.value)} style={inputStyle} />
            </Field>
            <Field label="Support phone" error={fieldErrors.supportPhone}>
              <input value={values.supportPhone} onChange={(e) => set('supportPhone', e.target.value)} placeholder="Optional" style={inputStyle} />
            </Field>
            <Field label="Currency code" error={fieldErrors.currency}>
              <input value={values.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} maxLength={3} style={{ ...inputStyle, width: 100 }} />
            </Field>

            <h3 style={{ ...sectionTitle, marginTop: 22 }}>Shipping & inventory</h3>
            <Field label="Free shipping threshold (₹)" error={fieldErrors.freeShippingThreshold} hint="Orders at or above this value ship free.">
              <input type="number" min={0} value={values.freeShippingThreshold} onChange={(e) => set('freeShippingThreshold', Number(e.target.value))} style={inputStyle} />
            </Field>
            <Field label="Shipping fee (₹)" error={fieldErrors.shippingFee} hint="Charged when the order is below the threshold.">
              <input type="number" min={0} value={values.shippingFee} onChange={(e) => set('shippingFee', Number(e.target.value))} style={inputStyle} />
            </Field>
            <Field label="Default low-stock threshold" error={fieldErrors.lowStockDefault}>
              <input type="number" min={0} value={values.lowStockDefault} onChange={(e) => set('lowStockDefault', Number(e.target.value))} style={inputStyle} />
            </Field>

            <div style={{ display: 'flex', gap: 10, marginTop: 22, flexWrap: 'wrap' }}>
              <button onClick={() => void save()} disabled={saving || !dirty} style={{ ...primaryBtn, opacity: !dirty && !saving ? 0.55 : 1, cursor: saving ? 'wait' : !dirty ? 'not-allowed' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Save size={14} /> {saving ? 'Saving…' : 'Save settings'}
              </button>
              <button onClick={reset} disabled={!dirty || saving} style={{ ...chipBtn, opacity: !dirty ? 0.55 : 1, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <RotateCcw size={13} /> Reset
              </button>
              {dirty && <span style={{ alignSelf: 'center', fontSize: 11, color: '#C47A28' }}>Unsaved changes</span>}
            </div>
          </div>

          <div style={sectionStyle}>
            <h3 style={sectionTitle}>Integrations</h3>
            <p style={{ fontSize: 12, color: '#8a9088', margin: '0 0 14px' }}>Status only. Credentials are managed server-side and never shown in the browser.</p>
            {integrations.length === 0 && <div style={{ fontSize: 12, color: '#8a9088' }}>No integration status available.</div>}
            {integrations.map((i) => (
              <div key={i.name} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: '1px solid #f0ede4' }}>
                {i.configured ? <CheckCircle2 size={16} style={{ color: '#244D3B', flexShrink: 0 }} /> : <Circle size={16} style={{ color: '#cfc9b8', flexShrink: 0 }} />}
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#292D28' }}>{i.name}</div>
                  <div style={{ fontSize: 11, color: '#8a9088' }}>{i.detail}</div>
                </div>
                <span style={{ marginLeft: 'auto', fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 4, background: i.configured ? '#E7EDE4' : '#F0EDE4', color: i.configured ? '#244D3B' : '#8a9088' }}>
                  {i.configured ? 'Configured' : 'Not set'}
                </span>
              </div>
            ))}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16, fontSize: 11, color: '#8a9088' }}>
              <Lock size={13} /> Secrets (SMTP password, Cloudinary API secret, database URI) are never sent to the frontend.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}


function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ display: 'block', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a9088', fontWeight: 600, marginBottom: 6 }}>{label}</label>
      {children}
      {hint && !error && <div style={{ fontSize: 11, color: '#8a9088', marginTop: 4 }}>{hint}</div>}
      {error && <div style={{ fontSize: 11, color: '#8B2F2F', marginTop: 4 }}>{error}</div>}
    </div>
  )
}

const sectionStyle: React.CSSProperties = { background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 22 }
const sectionTitle: React.CSSProperties = { fontFamily: 'Playfair Display, serif', fontSize: 15, color: '#244D3B', margin: '0 0 16px' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '10px 12px', border: '1px solid #E9E1D3', borderRadius: 8, fontSize: 13, background: '#fff', color: '#292D28' }
const chipBtn: React.CSSProperties = { border: '1px solid #E9E1D3', background: '#fff', color: '#5a6158', borderRadius: 8, padding: '9px 16px', fontSize: 12, cursor: 'pointer' }
const primaryBtn: React.CSSProperties = { border: '1px solid #244D3B', background: '#244D3B', color: '#fff', borderRadius: 8, padding: '9px 16px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }

