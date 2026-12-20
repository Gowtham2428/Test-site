import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Search, RefreshCw, Package, Truck, CreditCard, RotateCcw, MapPin, ChevronRight } from 'lucide-react'
import { api } from '../../lib/api'
import { ConfirmDialog, EmptyState, Pagination, Spinner } from '../components/Primitives'

type Address = { name?: string; line1?: string; line2?: string; city?: string; state?: string; postalCode?: string; country?: string }
type OrderItem = { product?: string; name: string; slug?: string; variant?: string; price: number; originalPrice?: number; quantity: number }
type AdminOrder = {
  _id: string
  orderNumber: string
  user?: { _id?: string; name?: string; email?: string; phone?: string }
  items: OrderItem[]
  shippingAddress?: Address
  subtotal: number
  discount: number
  shippingCharge: number
  tax: number
  totalAmount: number
  paymentMethod: string
  paymentStatus: string
  orderStatus: string
  trackingNumber?: string
  couponCode?: string
  cancellationDetails?: { reason?: string; cancelledAt?: string }
  refundDetails?: { reason?: string; refundedAt?: string; referrer?: string }
  createdAt?: string
  updatedAt?: string
}

const ORDER_STATUSES = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Returned'] as const
const PAYMENT_STATUSES = ['Pending', 'Paid', 'Failed', 'Refunded'] as const

// Mirrors the backend transition map in updateAdminOrder.
const VALID_TRANSITIONS: Record<string, string[]> = {
  Pending: ['Confirmed', 'Cancelled'],
  Confirmed: ['Processing', 'Cancelled'],
  Processing: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: ['Returned'],
  Returned: [],
  Cancelled: [],
}

const orderPill: Record<string, { color: string; bg: string }> = {
  Pending: { color: '#8a6d1f', bg: '#F5EFD8' },
  Confirmed: { color: '#244D3B', bg: '#E7EDE4' },
  Processing: { color: '#4a3b8f', bg: '#EAE6F5' },
  Shipped: { color: '#1f5c8a', bg: '#E0EBF3' },
  Delivered: { color: '#244D3B', bg: '#E7EDE4' },
  Cancelled: { color: '#8B2F2F', bg: '#F3E4E4' },
  Returned: { color: '#8B4513', bg: '#F3E8DD' },
}

function money(value: number | undefined | null): string {
  return value == null ? '—' : `₹${Number(value).toLocaleString('en-IN')}`
}

function formatDateTime(value?: string): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function statusPill(status: string) {
  return orderPill[status] || { color: '#8a9088', bg: '#F0EDE4' }
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [paymentStatus, setPaymentStatus] = useState('')

  const [selected, setSelected] = useState<AdminOrder | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [busyAction, setBusyAction] = useState('')

  const [cancelDialog, setCancelDialog] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [refundDialog, setRefundDialog] = useState(false)
  const [refundReason, setRefundReason] = useState('')
  const [trackDialog, setTrackDialog] = useState(false)
  const [trackingNumber, setTrackingNumber] = useState('')

  const PAGE_SIZE = 20

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    api.admin.orders({
      search: search || undefined,
      status: status || undefined,
      paymentStatus: paymentStatus || undefined,
      page,
      limit: PAGE_SIZE,
    })
      .then((r) => {
        setOrders(r.data || [])
        setTotal((r as any).pagination?.total ?? (r.data || []).length)
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load orders')
        setOrders([])
      })
      .finally(() => setLoading(false))
  }, [search, status, paymentStatus, page])

  useEffect(() => {
    const timer = setTimeout(load, 250)
    return () => clearTimeout(timer)
  }, [load])

  useEffect(() => { setPage(1) }, [search, status, paymentStatus])

  const openOrder = async (orderId: string) => {
    setSelected({ _id: orderId, orderNumber: '', items: [], totalAmount: 0, subtotal: 0, discount: 0, shippingCharge: 0, tax: 0, paymentMethod: '', paymentStatus: '', orderStatus: '' } as unknown as AdminOrder)
    setDetailLoading(true)
    try {
      const r = await api.admin.order(orderId)
      setSelected(r.data || null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load order details')
      setSelected(null)
    } finally {
      setDetailLoading(false)
    }
  }

  const act = async (action: () => Promise<unknown>, successMessage: string, key: string) => {
    setBusyAction(key)
    try {
      await action()
      toast.success(successMessage)
      load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed')
    } finally {
      setBusyAction('')
    }
  }

  const applyStatus = (target: string) => act(
    () => api.admin.updateOrderStatus(selected!._id, target),
    `Order marked as ${target.toLowerCase()}`,
    `status-${target}`,
  )

  const confirmCancel = async () => {
    if (cancelReason.trim().length < 3) {
      toast.error('Please provide a cancellation reason (min 3 characters)')
      return
    }
    await act(
      () => api.admin.updateOrderStatus(selected!._id, 'Cancelled'),
      'Order cancelled and stock restocked',
      'cancel',
    )
    setCancelDialog(false)
    setCancelReason('')
  }

  const confirmRefund = async () => {
    if (!selected) return
    await act(
      () => api.admin.refundOrder(selected._id, refundReason.trim() || undefined),
      `Refund recorded for ${money(selected.totalAmount)}`,
      'refund',
    )
    setRefundDialog(false)
    setRefundReason('')
  }

  const confirmTracking = async () => {
    if (!trackingNumber.trim()) { toast.error('Enter a tracking number'); return }
    await act(
      () => api.admin.updateOrderStatus(selected!._id, 'Shipped', trackingNumber.trim()),
      'Order marked as shipped',
      'ship',
    )
    setTrackDialog(false)
    setTrackingNumber('')
  }

  const canRefund = (o: AdminOrder) =>
    o.paymentStatus === 'Paid' && (o.orderStatus === 'Delivered' || o.orderStatus === 'Returned')

  const allowedTransitions = selected ? (VALID_TRANSITIONS[selected.orderStatus] || []) : []


  const customerLabel = (o: AdminOrder) => o.user?.name ? `${o.user.name}${o.user.email ? ` · ${o.user.email}` : ''}` : 'Unknown customer'

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 26, color: '#244D3B', margin: '0 0 4px' }}>Orders</h1>
          <p style={{ color: '#8a9088', fontSize: 13, margin: 0 }}>Manage store orders, statuses and refunds</p>
        </div>
        <button onClick={load} title="Refresh" style={{ ...chipBtn, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 180 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#8a9088' }} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by order number…" style={{ ...filterStyle, paddingLeft: 30, width: '100%' }} />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={filterStyle}>
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} style={filterStyle}>
          <option value="">All payments</option>
          {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {loading ? (
        <Spinner />
      ) : error ? (
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 40, textAlign: 'center', color: '#8B2F2F', fontSize: 13 }}>
          {error}
          <div style={{ marginTop: 12 }}>
            <button onClick={load} style={{ ...chipBtn, border: '1px solid #244D3B', color: '#244D3B', background: '#fff' }}>Try again</button>
          </div>
        </div>
      ) : orders.length === 0 ? (
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 28 }}>
          <EmptyState icon={<Package size={22} />} title="No orders found" sub="Adjust your filters, or new orders will appear here." />
        </div>
      ) : (
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, minWidth: 720 }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #E9E1D3', color: '#8a9088', textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: 10 }}>
                  <th style={{ textAlign: 'left', padding: '10px 12px' }}>Order</th>
                  <th style={{ textAlign: 'left', padding: '10px 12px' }}>Customer</th>
                  <th style={{ textAlign: 'right', padding: '10px 12px' }}>Items</th>
                  <th style={{ textAlign: 'right', padding: '10px 12px' }}>Total</th>
                  <th style={{ textAlign: 'center', padding: '10px 12px' }}>Payment</th>
                  <th style={{ textAlign: 'center', padding: '10px 12px' }}>Status</th>
                  <th style={{ textAlign: 'left', padding: '10px 12px' }}>Placed</th>
                  <th style={{ textAlign: 'right', padding: '10px 12px' }}></th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const sp = statusPill(o.orderStatus)
                  const payColor = o.paymentStatus === 'Paid' ? '#244D3B' : o.paymentStatus === 'Refunded' ? '#4a3b8f' : o.paymentStatus === 'Failed' ? '#8B2F2F' : '#8a6d1f'
                  return (
                    <tr key={o._id} style={{ borderBottom: '1px solid #f0ede4', cursor: 'pointer' }} onClick={() => openOrder(o._id)}>
                      <td style={{ padding: '10px 12px', fontWeight: 600, color: '#292D28' }}>
                        {o.orderNumber}
                        {o.couponCode && <div style={{ fontSize: 10, color: '#8a9088', fontWeight: 400 }}>Coupon: {o.couponCode}</div>}
                      </td>
                      <td style={{ padding: '10px 12px', color: '#5a6158' }}>{customerLabel(o)}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: '#5a6158' }}>{o.items.reduce((sum, it) => sum + it.quantity, 0)}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 600 }}>{money(o.totalAmount)}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'center', color: payColor, fontWeight: 600 }}>{o.paymentStatus}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                        <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 4, background: sp.bg, color: sp.color, fontWeight: 600 }}>{o.orderStatus}</span>
                      </td>
                      <td style={{ padding: '10px 12px', color: '#5a6158' }}>{formatDateTime(o.createdAt)}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: '#244D3B' }}><ChevronRight size={14} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div style={{ padding: '12px 16px', borderTop: '1px solid #E9E1D3' }}>
            <Pagination page={page} limit={PAGE_SIZE} total={total} onPage={setPage} />
          </div>
        </div>
      )}

      {selected && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(41,45,40,0.45)', zIndex: 200, display: 'flex', justifyContent: 'flex-end' }} onClick={(e) => { if (e.target === e.currentTarget) setSelected(null) }}>
          <div style={{ width: '100%', maxWidth: 480, background: '#FAF9F5', height: '100%', overflowY: 'auto', borderLeft: '1px solid #E9E1D3' }}>
            {detailLoading ? (
              <div style={{ padding: 40 }}><Spinner /></div>
            ) : (
              <OrderDetail
                order={selected}
                allowedTransitions={allowedTransitions}
                canRefund={canRefund(selected)}
                busyAction={busyAction}
                onClose={() => setSelected(null)}
                onApplyStatus={applyStatus}
                onOpenCancel={() => setCancelDialog(true)}
                onOpenRefund={() => setRefundDialog(true)}
                onOpenTrack={() => setTrackDialog(true)}
              />
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={cancelDialog}
        message={`Cancel ${selected?.orderNumber}? ${selected?.paymentStatus === 'Paid' ? 'Payment will be marked refunded and' : ''} all stock will be restocked to inventory.`}
        confirmLabel="Cancel order"
        onConfirm={() => void confirmCancel()}
        onCancel={() => setCancelDialog(false)}
      />

      {/* Refund confirmation */}
      {refundDialog && selected && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(41,45,40,0.55)', zIndex: 300, display: 'grid', placeItems: 'center', padding: 20 }}>
          <div style={{ background: '#fff', borderRadius: 16, maxWidth: 420, width: '100%', border: '1px solid #E9E1D3', padding: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#F3E4E4', display: 'grid', placeItems: 'center', color: '#8B2F2F' }}><RotateCcw size={16} /></div>
              <h3 style={{ margin: 0, fontFamily: 'Playfair Display, serif', fontSize: 16, color: '#244D3B' }}>Refund order {selected.orderNumber}</h3>
            </div>
            <p style={{ fontSize: 13, color: '#5a6158', margin: '0 0 12px' }}>
              {money(selected.totalAmount)} will be marked as refunded. Inventory is managed separately via the Inventory page — restock returned items there if needed.
            </p>
            <label style={{ ...labelStyle }}>Reason (optional)</label>
            <textarea
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              rows={2}
              placeholder="e.g. Item damaged in transit"
              style={{ ...filterStyle, width: '100%', resize: 'vertical', fontSize: 12 }}
            />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
              <button onClick={() => setRefundDialog(false)} style={{ ...chipBtn, padding: '9px 16px' }}>Cancel</button>
              <button
                onClick={() => void confirmRefund()}
                disabled={busyAction === 'refund'}
                style={{ ...chipBtn, border: '1px solid #8B2F2F', background: '#8B2F2F', color: '#fff', fontWeight: 600, padding: '9px 16px', cursor: busyAction === 'refund' ? 'wait' : 'pointer' }}
              >
                {busyAction === 'refund' ? 'Recording…' : 'Confirm refund'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tracking number dialog */}
      {trackDialog && selected && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(41,45,40,0.55)', zIndex: 300, display: 'grid', placeItems: 'center', padding: 20 }}>
          <div style={{ background: '#fff', borderRadius: 16, maxWidth: 420, width: '100%', border: '1px solid #E9E1D3', padding: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#E0EBF3', display: 'grid', placeItems: 'center', color: '#1f5c8a' }}><Truck size={16} /></div>
              <h3 style={{ margin: 0, fontFamily: 'Playfair Display, serif', fontSize: 16, color: '#244D3B' }}>Mark {selected.orderNumber} as shipped</h3>
            </div>
            <label style={labelStyle}>Tracking number</label>
            <input
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              placeholder="e.g. IND-123456789"
              autoFocus
              style={{ ...filterStyle, width: '100%' }}
            />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
              <button onClick={() => setTrackDialog(false)} style={{ ...chipBtn, padding: '9px 16px' }}>Cancel</button>
              <button
                onClick={() => void confirmTracking()}
                disabled={busyAction === 'ship'}
                style={{ ...chipBtn, border: '1px solid #244D3B', background: '#244D3B', color: '#fff', fontWeight: 600, padding: '9px 16px', cursor: busyAction === 'ship' ? 'wait' : 'pointer' }}
              >
                {busyAction === 'ship' ? 'Saving…' : 'Confirm shipping'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}


function OrderDetail({ order, allowedTransitions, canRefund, busyAction, onClose, onApplyStatus, onOpenCancel, onOpenRefund, onOpenTrack }: {
  order: AdminOrder
  allowedTransitions: string[]
  canRefund: boolean
  busyAction: string
  onClose: () => void
  onApplyStatus: (target: string) => void
  onOpenCancel: () => void
  onOpenRefund: () => void
  onOpenTrack: () => void
}) {
  const sp = statusPill(order.orderStatus)
  const addr = order.shippingAddress
  const payColor = order.paymentStatus === 'Paid' ? '#244D3B' : order.paymentStatus === 'Refunded' ? '#4a3b8f' : order.paymentStatus === 'Failed' ? '#8B2F2F' : '#8a6d1f'

  const renderAction = (label: string, onClick: () => void, variant: 'primary' | 'danger' | 'default') => (
    <button
      onClick={onClick}
      disabled={busyAction !== ''}
      style={{
        ...chipBtn,
        border: variant === 'primary' ? '1px solid #244D3B' : variant === 'danger' ? '1px solid #8B2F2F' : '1px solid #E9E1D3',
        background: variant === 'primary' ? '#244D3B' : variant === 'danger' ? '#8B2F2F' : '#fff',
        color: variant === 'primary' || variant === 'danger' ? '#fff' : '#5a6158',
        fontWeight: 600,
        padding: '9px 14px',
        cursor: busyAction ? 'wait' : 'pointer',
      }}
    >
      {label}
    </button>
  )

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '18px 20px', borderBottom: '1px solid #E9E1D3', position: 'sticky', top: 0, background: '#FAF9F5' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 18, color: '#244D3B', margin: 0 }}>{order.orderNumber}</h2>
            <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 4, background: sp.bg, color: sp.color, fontWeight: 600 }}>{order.orderStatus}</span>
          </div>
          <div style={{ fontSize: 11, color: '#8a9088', marginTop: 4 }}>{formatDateTime(order.createdAt)}</div>
        </div>
        <button onClick={onClose} style={{ border: 0, background: 'transparent', color: '#8a9088', fontSize: 22, cursor: 'pointer', lineHeight: 1 }} aria-label="Close">×</button>
      </div>

      <div style={{ padding: 20 }}>
        {/* Status actions */}
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 12, padding: 14, marginBottom: 14 }}>
          <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a9088', fontWeight: 600, marginBottom: 10 }}>Actions</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {allowedTransitions.filter((s) => s !== 'Cancelled' && s !== 'Shipped').map((target) =>
              renderAction(target === 'Returned' ? 'Mark returned' : `Mark ${target.toLowerCase()}`, () => onApplyStatus(target), target === 'Returned' ? 'default' : 'primary'),
            )}
            {allowedTransitions.includes('Shipped') && renderAction('Add tracking & ship', onOpenTrack, 'primary')}
            {allowedTransitions.includes('Cancelled') && renderAction('Cancel order', onOpenCancel, 'danger')}
            {canRefund && renderAction('Refund order', onOpenRefund, 'danger')}
            {allowedTransitions.length === 0 && !canRefund && (
              <span style={{ fontSize: 12, color: '#8a9088', alignSelf: 'center' }}>No further status changes available for this order.</span>
            )}
          </div>
        </div>

        {/* Payment */}
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 12, padding: 14, marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CreditCard size={15} style={{ color: '#8a9088' }} />
              <span style={{ fontSize: 12, color: '#5a6158' }}>{order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Razorpay'}</span>
            </div>
            <span style={{ fontSize: 12, fontWeight: 700, color: payColor }}>{order.paymentStatus}</span>
          </div>
          {order.paymentStatus === 'Refunded' && order.refundDetails?.reason && (
            <div style={{ fontSize: 11, color: '#8a9088', marginTop: 8 }}>Refund reason: {order.refundDetails.reason}</div>
          )}
          {order.cancellationDetails?.reason && (
            <div style={{ fontSize: 11, color: '#8B2F2F', marginTop: 8 }}>Cancelled: {order.cancellationDetails.reason}</div>
          )}
        </div>


        {/* Customer & shipping */}
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 12, padding: 14, marginBottom: 14 }}>
          <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a9088', fontWeight: 600, marginBottom: 10 }}>Customer & Shipping</div>
          <div style={{ fontSize: 13, color: '#292D28', fontWeight: 600 }}>{order.user?.name || 'Unknown customer'}</div>
          <div style={{ fontSize: 12, color: '#5a6158', marginTop: 4 }}>
            {order.user?.email}{order.user?.phone ? ` · ${order.user.phone}` : ''}
          </div>
          {addr && (
            <div style={{ display: 'flex', gap: 8, marginTop: 10, paddingTop: 10, borderTop: '1px solid #f0ede4' }}>
              <MapPin size={14} style={{ color: '#8a9088', flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 12, color: '#5a6158', lineHeight: 1.6 }}>
                {addr.name ? <><strong>{addr.name}</strong><br /></> : null}
                {addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}<br />
                {addr.city}, {addr.state} {addr.postalCode} {addr.country ? `· ${addr.country}` : ''}
              </div>
            </div>
          )}
          {order.trackingNumber && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, background: '#E0EBF3', border: '1px solid #B9D2E4', borderRadius: 8, padding: '8px 12px' }}>
              <Truck size={14} style={{ color: '#1f5c8a' }} />
              <span style={{ fontSize: 12, fontWeight: 600, color: '#1f5c8a' }}>{order.trackingNumber}</span>
            </div>
          )}
        </div>

        {/* Items & totals */}
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 12, padding: 14 }}>
          <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a9088', fontWeight: 600, marginBottom: 10 }}>Items ({order.items.length})</div>
          <div>
            {order.items.map((item, i) => (
              <div key={`${item.product || i}`} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 0', borderBottom: i < order.items.length - 1 ? '1px solid #f0ede4' : 'none' }}>
                <div>
                  <div style={{ fontSize: 13, color: '#292D28', fontWeight: 500 }}>{item.name}</div>
                  {item.variant && <div style={{ fontSize: 11, color: '#8a9088' }}>{item.variant}</div>}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 13, color: '#292D28' }}>{money(item.price)} × {item.quantity}</div>
                  <div style={{ fontSize: 11, color: '#8a9088' }}>{money(item.price * item.quantity)}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #E9E1D3', fontSize: 12, color: '#5a6158' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
            {order.discount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                <span>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span>
                <span style={{ color: '#244D3B' }}>−{money(order.discount)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}><span>Shipping</span><span>{order.shippingCharge === 0 ? 'Free' : money(order.shippingCharge)}</span></div>
            {order.tax > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}><span>Tax</span><span>{money(order.tax)}</span></div>}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTop: '1px solid #E9E1D3', fontSize: 13, fontWeight: 700, color: '#244D3B' }}>
              <span>Total</span><span>{money(order.totalAmount)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}


const chipBtn: React.CSSProperties = { border: '1px solid #E9E1D3', background: '#fff', color: '#5a6158', borderRadius: 8, padding: '7px 12px', fontSize: 12, cursor: 'pointer' }
const filterStyle: React.CSSProperties = { border: '1px solid #E9E1D3', borderRadius: 8, padding: '8px 10px', fontSize: 12, background: '#fff', color: '#5a6158' }
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a9088', fontWeight: 600, marginBottom: 6 }

