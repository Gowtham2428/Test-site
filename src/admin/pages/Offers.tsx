import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Plus, Pencil, Power, Trash2, RefreshCw, Tag } from 'lucide-react'
import { api } from '../../lib/api'
import { ConfirmDialog, EmptyState, Spinner } from '../components/Primitives'

type Offer = {
  _id: string
  name: string
  description?: string
  scope: 'product' | 'category'
  discountType: 'percentage' | 'fixed' | 'sale-price'
  discountValue: number
  products: Array<{ _id?: string; name: string; slug?: string; price?: number; images?: string[] } | string>
  categories: Array<{ _id?: string; name: string; slug?: string } | string>
  startDate: string
  endDate: string
  isActive: boolean
  priority: number
  computedStatus?: 'active' | 'scheduled' | 'expired' | 'disabled'
  createdByName?: string
  createdAt?: string
}

type Coupon = {
  _id: string
  code: string
  discountType: 'percentage' | 'fixed'
  discountValue: number
  minimumOrderAmount: number
  maximumDiscount?: number
  usageLimit?: number
  usedCount: number
  perCustomerUsageLimit?: number
  startDate: string
  expiryDate: string
  isActive: boolean
  createdAt?: string
}

const statusPill: Record<string, { color: string; bg: string; label: string }> = {
  active: { color: '#244D3B', bg: '#E7EDE4', label: 'Active' },
  scheduled: { color: '#8a6d1f', bg: '#F5EFD8', label: 'Scheduled' },
  expired: { color: '#8B2F2F', bg: '#F3E4E4', label: 'Expired' },
  disabled: { color: '#8a9088', bg: '#F0EDE4', label: 'Disabled' },
}

function toLocalInput(date: string | Date | undefined): string {
  if (!date) return ''
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

function formatDate(value: string | Date | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

function discountLabel(type: string, value: number): string {
  if (type === 'percentage') return `${value}% off`
  if (type === 'fixed') return `₹${value.toLocaleString('en-IN')} off`
  return `Buy at ₹${value.toLocaleString('en-IN')}`
}

export default function OffersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') === 'coupons' ? 'coupons' : 'offers'
  const [offers, setOffers] = useState<Offer[]>([])
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  const setTab = (next: string) => {
    const params = new URLSearchParams(searchParams)
    if (next === 'offers') params.delete('tab')
    else params.set('tab', next)
    setSearchParams(params, { replace: true })
  }

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    Promise.allSettled([
      api.admin.offers().then((r) => setOffers(r.data || [])),
      api.admin.coupons().then((r) => setCoupons(r.data || [])),
    ]).then(([offerRes, couponRes]) => {
      if (offerRes.status === 'rejected' && couponRes.status === 'rejected') {
        setError('Unable to load offers and coupons. Check your connection and try again.')
      } else if (couponRes.status === 'rejected') {
        toast.error('Coupons could not be loaded')
      } else if (offerRes.status === 'rejected') {
        toast.error('Offers could not be loaded')
      }
    }).finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  const withBusy = async (id: string, action: () => Promise<unknown>, successMessage: string) => {
    setBusyId(id)
    try {
      await action()
      toast.success(successMessage)
      load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed')
    } finally {
      setBusyId('')
    }
  }

  const toggleOffer = (o: Offer) => withBusy(o._id, () => api.admin.setOfferStatus(o._id, !o.isActive), o.isActive ? 'Offer deactivated' : 'Offer activated')
  const toggleCoupon = (c: Coupon) => withBusy(c._id, () => api.admin.setCouponStatus(c._id, !c.isActive), c.isActive ? 'Coupon deactivated' : 'Coupon activated')

  const deleteOffer = async (o: Pick<Offer, '_id'>) => {
    await withBusy(o._id, () => api.admin.deleteOffer(o._id), 'Offer deleted')
  }
  const deleteCoupon = async (c: Pick<Coupon, '_id' | 'usedCount' | 'code'>) => {
    try {
      await api.admin.deleteCoupon(c._id)
      toast.success(c.usedCount > 0 ? `Coupon "${c.code}" is in use — it was deactivated instead` : 'Coupon deleted')
      load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete coupon')
    }
  }

  const [editingOffer, setEditingOffer] = useState<Offer | 'new' | null>(null)
  const [editingCoupon, setEditingCoupon] = useState<Coupon | 'new' | null>(null)
  const [confirm, setConfirm] = useState<{ kind: 'offer' | 'coupon'; id: string; label: string } | null>(null)

  const doDelete = async () => {
    if (!confirm) return
    if (confirm.kind === 'offer') await deleteOffer({ _id: confirm.id })
    else await deleteCoupon({ _id: confirm.id, code: confirm.label, usedCount: 0 })
    setConfirm(null)
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 26, color: '#244D3B', margin: '0 0 4px' }}>Offers & Discounts</h1>
          <p style={{ color: '#8a9088', fontSize: 13, margin: 0 }}>Manage product offers and discount coupons</p>
        </div>
        <button onClick={load} title="Refresh" style={{ ...chipBtn, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      <div style={{ display: 'flex', gap: 4, marginBottom: 18, borderBottom: '1px solid #E9E1D3' }}>
        {(['offers', 'coupons'] as const).map((key) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            style={{
              border: 0, background: 'transparent', padding: '10px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
              color: tab === key ? '#244D3B' : '#8a9088',
              borderBottom: tab === key ? '2px solid #244D3B' : '2px solid transparent',
              marginBottom: -1,
              textTransform: 'capitalize',
            }}
          >
            {key === 'offers' ? `Offers (${offers.length})` : `Coupons (${coupons.length})`}
          </button>
        ))}
      </div>

      {editingOffer ? (
        <OfferForm offer={editingOffer === 'new' ? null : editingOffer} onClose={() => setEditingOffer(null)} onSaved={() => { setEditingOffer(null); load() }} />
      ) : editingCoupon ? (
        <CouponForm coupon={editingCoupon === 'new' ? null : editingCoupon} onClose={() => setEditingCoupon(null)} onSaved={() => { setEditingCoupon(null); load() }} />
      ) : loading ? (
        <Spinner />
      ) : error ? (
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 40, textAlign: 'center', color: '#8B2F2F', fontSize: 13 }}>
          {error}
          <div style={{ marginTop: 12 }}>
            <button onClick={load} style={{ ...chipBtn, border: '1px solid #244D3B', color: '#244D3B' }}>Try again</button>
          </div>
        </div>
      ) : tab === 'offers' ? (
        <OffersTab
          offers={offers}
          busyId={busyId}
          onNew={() => setEditingOffer('new')}
          onEdit={setEditingOffer}
          onToggle={toggleOffer}
          onDelete={(o) => setConfirm({ kind: 'offer', id: o._id, label: o.name })}
        />
      ) : (
        <CouponsTab
          coupons={coupons}
          busyId={busyId}
          onNew={() => setEditingCoupon('new')}
          onEdit={setEditingCoupon}
          onToggle={toggleCoupon}
          onDelete={(c) => setConfirm({ kind: 'coupon', id: c._id, label: c.code })}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        message={confirm?.kind === 'offer'
          ? `Delete offer "${confirm?.label}"? Products it applied to will revert to their regular prices.`
          : `Delete coupon "${confirm?.label}"? If it has recorded uses it will be deactivated instead.`}
        confirmLabel="Delete"
        onConfirm={() => void doDelete()}
        onCancel={() => setConfirm(null)}
      />
    </div>
  )
}


function OffersTab({ offers, busyId, onNew, onEdit, onToggle, onDelete }: {
  offers: Offer[]
  busyId: string
  onNew: () => void
  onEdit: (offer: Offer) => void
  onToggle: (offer: Offer) => void
  onDelete: (offer: Offer) => void
}) {
  if (offers.length === 0) {
    return (
      <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 28 }}>
        <EmptyState icon={<Tag size={22} />} title="No offers yet" sub="Create your first offer to run product or category discounts." />
        <div style={{ textAlign: 'center', marginTop: 6 }}>
          <button onClick={onNew} style={{ ...chipBtn, border: '1px solid #244D3B', background: '#244D3B', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Plus size={13} /> New offer
          </button>
        </div>
      </div>
    )
  }
  return (
    <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '10px 14px', borderBottom: '1px solid #E9E1D3' }}>
        <button onClick={onNew} style={{ ...chipBtn, border: '1px solid #244D3B', background: '#244D3B', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Plus size={13} /> New offer
        </button>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, minWidth: 720 }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #E9E1D3', color: '#8a9088', textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: 10 }}>
              <th style={{ textAlign: 'left', padding: '10px 12px' }}>Offer</th>
              <th style={{ textAlign: 'left', padding: '10px 12px' }}>Scope</th>
              <th style={{ textAlign: 'right', padding: '10px 12px' }}>Discount</th>
              <th style={{ textAlign: 'left', padding: '10px 12px' }}>Valid</th>
              <th style={{ textAlign: 'center', padding: '10px 12px' }}>Status</th>
              <th style={{ textAlign: 'right', padding: '10px 12px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {offers.map((o) => {
              const pill = statusPill[o.computedStatus || 'disabled']
              const scopeNames = o.products.map((p) => (typeof p === 'string' ? p : p.name)).slice(0, 2).join(', ') || o.categories.map((c) => (typeof c === 'string' ? c : c.name)).slice(0, 2).join(', ')
              const scopeCount = o.scope === 'product' ? o.products.length : o.categories.length
              return (
                <tr key={o._id} style={{ borderBottom: '1px solid #f0ede4', opacity: busyId === o._id ? 0.55 : 1 }}>
                  <td style={{ padding: '10px 12px' }}>
                    <div style={{ fontWeight: 600, color: '#292D28' }}>{o.name}</div>
                    {o.description && <div style={{ fontSize: 10, color: '#8a9088', marginTop: 2 }}>{o.description}</div>}
                  </td>
                  <td style={{ padding: '10px 12px', color: '#5a6158' }}>
                    <div style={{ textTransform: 'capitalize' }}>{o.scope}</div>
                    {scopeCount > 0 && <div style={{ fontSize: 10, color: '#8a9088' }}>{scopeNames}{scopeCount > 2 ? ` +${scopeCount - 2} more` : ''}</div>}
                  </td>
                  <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 600, color: '#244D3B' }}>
                    {discountLabel(o.discountType, o.discountValue)}
                  </td>
                  <td style={{ padding: '10px 12px', color: '#5a6158' }}>{formatDate(o.startDate)} – {formatDate(o.endDate)}</td>
                  <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                    <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 4, background: pill.bg, color: pill.color, fontWeight: 600 }}>{pill.label}</span>
                  </td>
                  <td style={{ padding: '10px 12px' }}>
                    <RowActions onEdit={() => onEdit(o)} onToggle={() => onToggle(o)} onDelete={() => onDelete(o)} active={o.isActive} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}


function CouponsTab({ coupons, busyId, onNew, onEdit, onToggle, onDelete }: {
  coupons: Coupon[]
  busyId: string
  onNew: () => void
  onEdit: (coupon: Coupon) => void
  onToggle: (coupon: Coupon) => void
  onDelete: (coupon: Coupon) => void
}) {
  if (coupons.length === 0) {
    return (
      <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 28 }}>
        <EmptyState icon={<Tag size={22} />} title="No coupons yet" sub="Create a discount code you can share with customers." />
        <div style={{ textAlign: 'center', marginTop: 6 }}>
          <button onClick={onNew} style={{ ...chipBtn, border: '1px solid #244D3B', background: '#244D3B', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Plus size={13} /> New coupon
          </button>
        </div>
      </div>
    )
  }
  return (
    <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '10px 14px', borderBottom: '1px solid #E9E1D3' }}>
        <button onClick={onNew} style={{ ...chipBtn, border: '1px solid #244D3B', background: '#244D3B', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Plus size={13} /> New coupon
        </button>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, minWidth: 760 }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #E9E1D3', color: '#8a9088', textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: 10 }}>
              <th style={{ textAlign: 'left', padding: '10px 12px' }}>Code</th>
              <th style={{ textAlign: 'right', padding: '10px 12px' }}>Discount</th>
              <th style={{ textAlign: 'right', padding: '10px 12px' }}>Min. order</th>
              <th style={{ textAlign: 'right', padding: '10px 12px' }}>Usage</th>
              <th style={{ textAlign: 'left', padding: '10px 12px' }}>Valid</th>
              <th style={{ textAlign: 'center', padding: '10px 12px' }}>Status</th>
              <th style={{ textAlign: 'right', padding: '10px 12px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {coupons.map((c) => {
              const expired = new Date(c.expiryDate) < new Date()
              const pill = statusPill[expired ? 'expired' : c.isActive ? 'active' : 'disabled']
              const used = c.usageLimit ? `${c.usedCount}/${c.usageLimit}` : String(c.usedCount)
              return (
                <tr key={c._id} style={{ borderBottom: '1px solid #f0ede4', opacity: busyId === c._id ? 0.55 : 1 }}>
                  <td style={{ padding: '10px 12px' }}>
                    <code style={{ background: '#FAF9F5', border: '1px solid #E9E1D3', borderRadius: 6, padding: '3px 8px', fontSize: 12, fontWeight: 700, color: '#244D3B', letterSpacing: '0.04em' }}>{c.code}</code>
                  </td>
                  <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 600, color: '#244D3B' }}>
                    {c.discountType === 'percentage' ? `${c.discountValue}% off` : `₹${c.discountValue.toLocaleString('en-IN')} off`}
                    {c.maximumDiscount ? <span style={{ color: '#8a9088', fontWeight: 400 }}> (max ₹{c.maximumDiscount})</span> : null}
                  </td>
                  <td style={{ padding: '10px 12px', textAlign: 'right', color: '#5a6158' }}>{c.minimumOrderAmount > 0 ? `₹${c.minimumOrderAmount.toLocaleString('en-IN')}` : '—'}</td>
                  <td style={{ padding: '10px 12px', textAlign: 'right', color: '#5a6158' }}>{used}</td>
                  <td style={{ padding: '10px 12px', color: '#5a6158' }}>{formatDate(c.startDate)} – {formatDate(c.expiryDate)}</td>
                  <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                    <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 4, background: pill.bg, color: pill.color, fontWeight: 600 }}>{pill.label}</span>
                  </td>
                  <td style={{ padding: '10px 12px' }}>
                    <RowActions onEdit={() => onEdit(c)} onToggle={() => onToggle(c)} onDelete={() => onDelete(c)} active={c.isActive} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function RowActions({ onEdit, onToggle, onDelete, active }: { onEdit: () => void; onToggle: () => void; onDelete: () => void; active: boolean }) {
  return (
    <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
      <RowActionBtn title="Edit" onClick={onEdit}><Pencil size={13} /></RowActionBtn>
      <RowActionBtn title={active ? 'Deactivate' : 'Activate'} onClick={onToggle}><Power size={13} /></RowActionBtn>
      <RowActionBtn title="Delete" onClick={onDelete} danger><Trash2 size={13} /></RowActionBtn>
    </div>
  )
}

function RowActionBtn({ title, onClick, danger, children }: { title: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button title={title} aria-label={title} onClick={onClick} style={{ border: '1px solid #E9E1D3', background: '#fff', borderRadius: 6, width: 26, height: 26, display: 'grid', placeItems: 'center', cursor: 'pointer', color: danger ? '#8B2F2F' : '#5a6158' }}>
      {children}
    </button>
  )
}

const chipBtn: React.CSSProperties = { border: '1px solid #E9E1D3', background: '#fff', color: '#5a6158', borderRadius: 8, padding: '7px 12px', fontSize: 12, cursor: 'pointer' }


function OfferForm({ offer, onClose, onSaved }: { offer: Offer | null; onClose: () => void; onSaved: () => void }) {
  const [values, setValues] = useState({
    name: offer?.name ?? '',
    description: offer?.description ?? '',
    scope: (offer?.scope ?? 'category') as 'product' | 'category',
    discountType: (offer?.discountType ?? 'percentage') as 'percentage' | 'fixed' | 'sale-price',
    discountValue: offer?.discountValue ?? 0,
    productIds: offer?.scope === 'product' ? offer.products.map((p) => (typeof p === 'string' ? p : p._id || '')).filter(Boolean) : [],
    categoryIds: offer?.scope === 'category' ? offer.categories.map((c) => (typeof c === 'string' ? c : c._id || '')).filter(Boolean) : [],
    startDate: toLocalInput(offer?.startDate),
    endDate: toLocalInput(offer?.endDate),
    isActive: offer?.isActive ?? true,
    priority: offer?.priority ?? 0,
  })
  const [products, setProducts] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api.admin.products({ limit: 500 }).then((r) => setProducts((r.data || []).map((p: any) => ({ _id: p._id, name: p.name })))).catch(() => setProducts([]))
    api.admin.categories().then((r) => setCategories(r.data || [])).catch(() => setCategories([]))
  }, [])

  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }))
    if (errors[key as string]) setErrors((prev) => { const next = { ...prev }; delete next[key as string]; return next })
  }

  const toggleIn = (list: string[], id: string) => list.includes(id) ? list.filter((x) => x !== id) : [...list, id]

  const validate = () => {
    const e: Record<string, string> = {}
    if (values.name.trim().length < 2) e.name = 'Offer name is required (min 2 characters)'
    if (!values.discountValue || values.discountValue <= 0) e.discountValue = 'Enter a discount value greater than zero'
    if (values.discountType === 'percentage' && values.discountValue > 90) e.discountValue = 'Percentage discounts cannot exceed 90%'
    if (!values.startDate) e.startDate = 'Start date is required'
    if (!values.endDate) e.endDate = 'End date is required'
    if (values.startDate && values.endDate && new Date(values.endDate) <= new Date(values.startDate)) e.endDate = 'End date must be after the start date'
    if (values.scope === 'product' && values.productIds.length === 0) e.products = 'Select at least one product'
    if (values.scope === 'category' && values.categoryIds.length === 0) e.categories = 'Select at least one category'
    return e
  }

  const save = async () => {
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) { toast.error('Please fix the highlighted fields'); return }
    setSaving(true)
    const payload = {
      name: values.name.trim(),
      description: values.description.trim() || undefined,
      scope: values.scope,
      discountType: values.discountType,
      discountValue: Number(values.discountValue),
      products: values.scope === 'product' ? values.productIds : [],
      categories: values.scope === 'category' ? values.categoryIds : [],
      startDate: new Date(values.startDate).toISOString(),
      endDate: new Date(values.endDate + 'T23:59:59').toISOString(),
      isActive: values.isActive,
      priority: Number(values.priority) || 0,
    }
    try {
      if (offer?._id) {
        await api.admin.updateOffer(offer._id, payload)
        toast.success('Offer updated')
      } else {
        await api.admin.createOffer(payload)
        toast.success('Offer created')
      }
      onSaved()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save offer'
      if (/end date|start date|dates/i.test(message)) setErrors({ endDate: message })
      if (/zero|value/i.test(message)) setErrors({ discountValue: message })
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  const f = inputStyle


  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
        <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 20, color: '#244D3B', margin: 0 }}>{offer ? 'Edit Offer' : 'New Offer'}</h2>
        <button onClick={onClose} style={{ border: 0, background: 'transparent', color: '#8a9088', cursor: 'pointer', fontSize: 20 }} aria-label="Close">×</button>
      </div>

      <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 22 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
          <div style={{ gridColumn: 'span 2' }}>
            <label style={labelStyle}>Offer name *</label>
            <input value={values.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Monsoon Sale 20%" style={f} />
            {errors.name && <FieldError text={errors.name} />}
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <label style={labelStyle}>Description</label>
            <input value={values.description} onChange={(e) => set('description', e.target.value)} placeholder="Shown to customers (optional)" style={f} />
          </div>
        </div>

        <div style={{ marginTop: 16 }}>
          <label style={labelStyle}>Discount</label>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <select value={values.discountType} onChange={(e) => set('discountType', e.target.value as typeof values.discountType)} style={{ ...f, width: 'auto' }}>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed amount (₹)</option>
              <option value="sale-price">Sale price (₹)</option>
            </select>
            <input type="number" min={0} value={values.discountValue || ''} onChange={(e) => set('discountValue', Number(e.target.value))} placeholder={values.discountType === 'percentage' ? 'e.g. 20' : 'e.g. 150'} style={{ ...f, width: 140 }} />
            {values.discountType === 'percentage'
              ? <span style={{ fontSize: 12, color: '#8a9088' }}>% off — applies to each item's regular price</span>
              : <span style={{ fontSize: 12, color: '#8a9088' }}>{values.discountType === 'fixed' ? '₹ off each item' : 'New price per unit'}</span>}
          </div>
          {errors.discountValue && <FieldError text={errors.discountValue} />}
        </div>

        <div style={{ marginTop: 16 }}>
          <label style={labelStyle}>Applies to</label>
          <div style={{ display: 'flex', gap: 18, marginBottom: 10 }}>
            <ScopeChoice checked={values.scope === 'category'} onClick={() => set('scope', 'category')} label="Categories" />
            <ScopeChoice checked={values.scope === 'product'} onClick={() => set('scope', 'product')} label="Specific products" />
          </div>
          {values.scope === 'category' ? (
            <PickerGrid
              items={categories.map((c) => ({ id: c._id, label: c.name }))}
              selected={values.categoryIds}
              onToggle={(id) => set('categoryIds', toggleIn(values.categoryIds, id))}
              empty="No categories available"
            />
          ) : (
            <PickerGrid
              items={products.map((p) => ({ id: p._id, label: p.name }))}
              selected={values.productIds}
              onToggle={(id) => set('productIds', toggleIn(values.productIds, id))}
              empty="No products available"
            />
          )}
          {errors.categories && <FieldError text={errors.categories} />}
          {errors.products && <FieldError text={errors.products} />}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, marginTop: 18 }}>
          <div>
            <label style={labelStyle}>Start date *</label>
            <input type="date" value={values.startDate} onChange={(e) => set('startDate', e.target.value)} style={f} />
            {errors.startDate && <FieldError text={errors.startDate} />}
          </div>
          <div>
            <label style={labelStyle}>End date *</label>
            <input type="date" value={values.endDate} onChange={(e) => set('endDate', e.target.value)} style={f} />
            {errors.endDate && <FieldError text={errors.endDate} />}
          </div>
          <div>
            <label style={labelStyle}>Priority</label>
            <input type="number" value={values.priority} onChange={(e) => set('priority', Number(e.target.value))} style={f} />
            <div style={{ ...hintStyle, marginTop: 4 }}>Higher takes precedence when offers overlap</div>
          </div>
          <div>
            <label style={labelStyle}>Launch state</label>
            <select value={values.isActive ? 'active' : 'inactive'} onChange={(e) => set('isActive', e.target.value === 'active')} style={f}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 22, paddingTop: 18, borderTop: '1px solid #E9E1D3' }}>
          <button onClick={onClose} style={{ ...chipBtn, padding: '10px 18px' }}>Cancel</button>
          <button onClick={() => void save()} disabled={saving} style={{ ...chipBtn, border: '1px solid #244D3B', background: '#244D3B', color: '#fff', fontWeight: 600, padding: '10px 18px', cursor: saving ? 'wait' : 'pointer' }}>
            {saving ? 'Saving…' : offer ? 'Save changes' : 'Create offer'}
          </button>
        </div>
      </div>
    </div>
  )
}

function PickerGrid({ items, selected, onToggle, empty }: { items: Array<{ id: string; label: string }>; selected: string[]; onToggle: (id: string) => void; empty: string }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 8, maxHeight: 180, overflowY: 'auto', border: '1px solid #E9E1D3', borderRadius: 10, padding: 12, background: '#FAF9F5' }}>
      {items.length === 0 ? <span style={{ fontSize: 12, color: '#8a9088' }}>{empty}</span> : items.map((item) => (
        <label key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: '#292D28', cursor: 'pointer' }}>
          <input type="checkbox" checked={selected.includes(item.id)} onChange={() => onToggle(item.id)} style={{ accentColor: '#244D3B' }} />
          {item.label}
        </label>
      ))}
    </div>
  )
}

function ScopeChoice({ checked, onClick, label }: { checked: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} style={{ border: checked ? '1px solid #244D3B' : '1px solid #E9E1D3', background: checked ? '#E7EDE4' : '#fff', color: checked ? '#244D3B' : '#5a6158', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
      {label}
    </button>
  )
}

function FieldError({ text }: { text: string }) {
  return <div style={{ color: '#8B2F2F', fontSize: 11, marginTop: 4 }}>{text}</div>
}


function CouponForm({ coupon, onClose, onSaved }: { coupon: Coupon | null; onClose: () => void; onSaved: () => void }) {
  const [values, setValues] = useState({
    code: coupon?.code ?? '',
    discountType: (coupon?.discountType ?? 'percentage') as 'percentage' | 'fixed',
    discountValue: coupon?.discountValue ?? 0,
    minimumOrderAmount: coupon?.minimumOrderAmount ?? 0,
    maximumDiscount: coupon?.maximumDiscount ?? 0,
    usageLimit: coupon?.usageLimit ?? 0,
    perCustomerUsageLimit: coupon?.perCustomerUsageLimit ?? 0,
    startDate: toLocalInput(coupon?.startDate),
    expiryDate: toLocalInput(coupon?.expiryDate),
    isActive: coupon?.isActive ?? true,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }))
    if (errors[key as string]) setErrors((prev) => { const next = { ...prev }; delete next[key as string]; return next })
  }

  const validate = () => {
    const e: Record<string, string> = {}
    const code = values.code.trim().toUpperCase()
    if (code.length < 3) e.code = 'Code must be at least 3 characters'
    else if (!/^[A-Z0-9-]+$/.test(code)) e.code = 'Code may only use A–Z, 0–9 or hyphens'
    if (!values.discountValue || values.discountValue <= 0) e.discountValue = 'Enter a discount value greater than zero'
    if (values.discountType === 'percentage' && values.discountValue > 90) e.discountValue = 'Percentage discounts cannot exceed 90%'
    if (values.minimumOrderAmount < 0) e.minimumOrderAmount = 'Minimum order cannot be negative'
    if (values.maximumDiscount < 0) e.maximumDiscount = 'Maximum discount cannot be negative'
    if (values.usageLimit !== 0 && !Number.isInteger(values.usageLimit)) e.usageLimit = 'Usage limit must be a whole number (0 = unlimited)'
    if (values.perCustomerUsageLimit !== 0 && !Number.isInteger(values.perCustomerUsageLimit)) e.perCustomerUsageLimit = 'Per-customer limit must be a whole number (0 = unlimited)'
    if (!values.startDate) e.startDate = 'Start date is required'
    if (!values.expiryDate) e.expiryDate = 'Expiry date is required'
    if (values.startDate && values.expiryDate && new Date(values.expiryDate) <= new Date(values.startDate)) e.expiryDate = 'Expiry date must be after the start date'
    return e
  }

  const save = async () => {
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) { toast.error('Please fix the highlighted fields'); return }
    setSaving(true)
    const payload = {
      code: values.code.trim().toUpperCase(),
      discountType: values.discountType,
      discountValue: Number(values.discountValue),
      minimumOrderAmount: Number(values.minimumOrderAmount) || 0,
      maximumDiscount: values.maximumDiscount > 0 ? Number(values.maximumDiscount) : undefined,
      usageLimit: values.usageLimit > 0 ? Number(values.usageLimit) : undefined,
      perCustomerUsageLimit: values.perCustomerUsageLimit > 0 ? Number(values.perCustomerUsageLimit) : undefined,
      startDate: new Date(values.startDate).toISOString(),
      expiryDate: new Date(values.expiryDate + 'T23:59:59').toISOString(),
      isActive: values.isActive,
    }
    try {
      if (coupon?._id) {
        await api.admin.updateCoupon(coupon._id, payload)
        toast.success('Coupon updated')
      } else {
        await api.admin.createCoupon(payload)
        toast.success(`Coupon ${payload.code} created`)
      }
      onSaved()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save coupon'
      if (/code/i.test(message)) setErrors({ code: message })
      if (/expiry|start date/i.test(message)) setErrors({ expiryDate: message })
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  const f = inputStyle


  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
        <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 20, color: '#244D3B', margin: 0 }}>{coupon ? `Edit ${coupon.code}` : 'New Coupon'}</h2>
        <button onClick={onClose} style={{ border: 0, background: 'transparent', color: '#8a9088', cursor: 'pointer', fontSize: 20 }} aria-label="Close">×</button>
      </div>

      <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 22 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
          <div>
            <label style={labelStyle}>Coupon code *</label>
            <input value={values.code} onChange={(e) => set('code', e.target.value.toUpperCase())} placeholder="e.g. SAVE20" style={{ ...f, fontFamily: 'monospace', letterSpacing: '0.06em' }} />
            {errors.code && <FieldError text={errors.code} />}
          </div>
          <div>
            <label style={labelStyle}>Discount type</label>
            <select value={values.discountType} onChange={(e) => set('discountType', e.target.value as typeof values.discountType)} style={f}>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed amount (₹)</option>
            </select>
          </div>
          <div>
            <label style={labelStyle}>{values.discountType === 'percentage' ? 'Discount % *' : 'Discount amount (₹) *'}</label>
            <input type="number" min={0} value={values.discountValue || ''} onChange={(e) => set('discountValue', Number(e.target.value))} style={f} />
            {errors.discountValue && <FieldError text={errors.discountValue} />}
          </div>
          <div>
            <label style={labelStyle}>Max discount (₹)</label>
            <input type="number" min={0} value={values.maximumDiscount || ''} onChange={(e) => set('maximumDiscount', Number(e.target.value))} placeholder="0 = no cap" style={f} />
            <div style={{ ...hintStyle, marginTop: 4 }}>Caps what a customer can save with this code</div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14, marginTop: 14 }}>
          <div>
            <label style={labelStyle}>Min. order value (₹)</label>
            <input type="number" min={0} value={values.minimumOrderAmount || ''} onChange={(e) => set('minimumOrderAmount', Number(e.target.value))} placeholder="0 = any order" style={f} />
            {errors.minimumOrderAmount && <FieldError text={errors.minimumOrderAmount} />}
          </div>
          <div>
            <label style={labelStyle}>Total usage limit</label>
            <input type="number" min={0} value={values.usageLimit || ''} onChange={(e) => set('usageLimit', Number(e.target.value))} placeholder="0 = unlimited" style={f} />
            {errors.usageLimit && <FieldError text={errors.usageLimit} />}
          </div>
          <div>
            <label style={labelStyle}>Per-customer limit</label>
            <input type="number" min={0} value={values.perCustomerUsageLimit || ''} onChange={(e) => set('perCustomerUsageLimit', Number(e.target.value))} placeholder="0 = unlimited" style={f} />
            {errors.perCustomerUsageLimit && <FieldError text={errors.perCustomerUsageLimit} />}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, marginTop: 14 }}>
          <div>
            <label style={labelStyle}>Valid from *</label>
            <input type="date" value={values.startDate} onChange={(e) => set('startDate', e.target.value)} style={f} />
            {errors.startDate && <FieldError text={errors.startDate} />}
          </div>
          <div>
            <label style={labelStyle}>Expires *</label>
            <input type="date" value={values.expiryDate} onChange={(e) => set('expiryDate', e.target.value)} style={f} />
            {errors.expiryDate && <FieldError text={errors.expiryDate} />}
          </div>
          <div>
            <label style={labelStyle}>State</label>
            <select value={values.isActive ? 'active' : 'inactive'} onChange={(e) => set('isActive', e.target.value === 'active')} style={f}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 22, paddingTop: 18, borderTop: '1px solid #E9E1D3' }}>
          <button onClick={onClose} style={{ ...chipBtn, padding: '10px 18px' }}>Cancel</button>
          <button onClick={() => void save()} disabled={saving} style={{ ...chipBtn, border: '1px solid #244D3B', background: '#244D3B', color: '#fff', fontWeight: 600, padding: '10px 18px', cursor: saving ? 'wait' : 'pointer' }}>
            {saving ? 'Saving…' : coupon ? 'Save changes' : 'Create coupon'}
          </button>
        </div>
      </div>
    </div>
  )
}

const inputStyle: React.CSSProperties = { width: '100%', padding: '10px 12px', border: '1px solid #E9E1D3', borderRadius: 8, fontSize: 13, background: '#fff', color: '#292D28' }
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a9088', fontWeight: 600, marginBottom: 6 }
const hintStyle: React.CSSProperties = { fontSize: 11, color: '#8a9088' }

