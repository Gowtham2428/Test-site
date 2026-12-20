import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Search, RefreshCw, Users, ShieldCheck, ShieldOff, ChevronRight, Mail, Phone, Calendar, MapPin, ShoppingBag } from 'lucide-react'
import { api } from '../../lib/api'
import { ConfirmDialog, EmptyState, Spinner } from '../components/Primitives'

type Customer = {
  _id: string
  name: string
  email: string
  phone?: string
  role?: string
  accountStatus: 'active' | 'suspended'
  addresses?: Array<{ label?: string; line1?: string; city?: string; state?: string; postalCode?: string }>
  createdAt?: string
  totalOrders: number
  totalSpent: number
  lastOrderDate?: string | null
}

type CustomerDetails = {
  customer: Customer
  orders: Array<{ _id: string; orderNumber: string; totalAmount: number; orderStatus: string; paymentStatus: string; createdAt?: string }>
  metrics: { totalOrders: number; totalSpent: number; averageOrderValue: number }
}

function money(value: number | undefined | null): string {
  return value == null ? '₹0' : `₹${Number(value).toLocaleString('en-IN')}`
}

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sort, setSort] = useState('newest')
  const [busyId, setBusyId] = useState('')

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [details, setDetails] = useState<CustomerDetails | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const [confirm, setConfirm] = useState<{ customer: Customer; nextStatus: 'active' | 'suspended' } | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    api.admin.customers({
      search: search || undefined,
      accountStatus: statusFilter || undefined,
      sort,
    })
      .then((r) => setCustomers(r.data || []))
      .catch((err) => { setError(err instanceof Error ? err.message : 'Unable to load customers'); setCustomers([]) })
      .finally(() => setLoading(false))
  }, [search, statusFilter, sort])

  useEffect(() => {
    const timer = setTimeout(load, 250)
    return () => clearTimeout(timer)
  }, [load])

  const openDetails = async (id: string) => {
    setSelectedId(id)
    setDetails(null)
    setDetailLoading(true)
    try {
      const r = await api.admin.customer(id)
      setDetails(r.data as CustomerDetails)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load customer details')
      setSelectedId(null)
    } finally {
      setDetailLoading(false)
    }
  }

  const applyStatus = async () => {
    if (!confirm) return
    const { customer, nextStatus } = confirm
    setBusyId(customer._id)
    try {
      await api.admin.updateCustomerStatus(customer._id, nextStatus)
      toast.success(nextStatus === 'suspended' ? 'Customer suspended' : 'Customer activated')
      setConfirm(null)
      load()
      if (selectedId === customer._id) await openDetails(customer._id)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update status')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 26, color: '#244D3B', margin: '0 0 4px' }}>Customers</h1>
          <p style={{ color: '#8a9088', fontSize: 13, margin: 0 }}>{customers.length} customer{customers.length === 1 ? '' : 's'} · manage accounts and view history</p>
        </div>
        <button onClick={load} title="Refresh" style={{ ...chipBtn, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px', minWidth: 180 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#8a9088' }} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, email or phone…" style={{ ...filterStyle, paddingLeft: 30, width: '100%' }} />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={filterStyle}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} style={filterStyle}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="name">Name A–Z</option>
        </select>
      </div>

      {loading ? (
        <Spinner />
      ) : error ? (
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 40, textAlign: 'center', color: '#8B2F2F', fontSize: 13 }}>
          {error}
          <div style={{ marginTop: 12 }}><button onClick={load} style={{ ...chipBtn, border: '1px solid #244D3B', color: '#244D3B' }}>Try again</button></div>
        </div>
      ) : customers.length === 0 ? (
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 28 }}>
          <EmptyState icon={<Users size={22} />} title="No customers found" sub="Adjust your filters, or customers will appear here after they register." />
        </div>
      ) : (
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, minWidth: 720 }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #E9E1D3', color: '#8a9088', textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: 10 }}>
                  <th style={{ textAlign: 'left', padding: '10px 12px' }}>Customer</th>
                  <th style={{ textAlign: 'left', padding: '10px 12px' }}>Contact</th>
                  <th style={{ textAlign: 'left', padding: '10px 12px' }}>Registered</th>
                  <th style={{ textAlign: 'right', padding: '10px 12px' }}>Orders</th>
                  <th style={{ textAlign: 'right', padding: '10px 12px' }}>Spent</th>
                  <th style={{ textAlign: 'center', padding: '10px 12px' }}>Status</th>
                  <th style={{ textAlign: 'right', padding: '10px 12px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>

                {customers.map((c) => (
                  <tr key={c._id} style={{ borderBottom: '1px solid #f0ede4', opacity: busyId === c._id ? 0.55 : 1 }}>
                    <td style={{ padding: '10px 12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ width: 30, height: 30, borderRadius: '50%', background: '#E9E1D3', color: '#244D3B', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 600 }}>{c.name?.[0]?.toUpperCase() || '?'}</span>
                        <div style={{ fontWeight: 600, color: '#292D28' }}>{c.name}</div>
                      </div>
                    </td>
                    <td style={{ padding: '10px 12px', color: '#5a6158' }}>
                      <div>{c.email}</div>
                      {c.phone && <div style={{ fontSize: 11, color: '#8a9088' }}>{c.phone}</div>}
                    </td>
                    <td style={{ padding: '10px 12px', color: '#5a6158' }}>{formatDate(c.createdAt)}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 600 }}>{c.totalOrders}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: '#244D3B', fontWeight: 600 }}>{money(c.totalSpent)}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                      <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 4, fontWeight: 600, background: c.accountStatus === 'active' ? '#E7EDE4' : '#F3E4E4', color: c.accountStatus === 'active' ? '#244D3B' : '#8B2F2F' }}>
                        {c.accountStatus === 'active' ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                        <IconBtn title="View details" onClick={() => void openDetails(c._id)}><ChevronRight size={13} /></IconBtn>
                        <IconBtn
                          title={c.accountStatus === 'active' ? 'Suspend' : 'Activate'}
                          danger={c.accountStatus === 'active'}
                          onClick={() => setConfirm({ customer: c, nextStatus: c.accountStatus === 'active' ? 'suspended' : 'active' })}
                        >
                          {c.accountStatus === 'active' ? <ShieldOff size={13} /> : <ShieldCheck size={13} />}
                        </IconBtn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}


      {selectedId && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(41,45,40,0.45)', zIndex: 200, display: 'flex', justifyContent: 'flex-end' }} onClick={(e) => { if (e.target === e.currentTarget) setSelectedId(null) }}>
          <div style={{ width: '100%', maxWidth: 460, background: '#FAF9F5', height: '100%', overflowY: 'auto', borderLeft: '1px solid #E9E1D3' }}>
            {detailLoading || !details ? (
              <div style={{ padding: 40 }}><Spinner /></div>
            ) : (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '18px 20px', borderBottom: '1px solid #E9E1D3' }}>
                  <div>
                    <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 18, color: '#244D3B', margin: 0 }}>{details.customer.name}</h2>
                    <div style={{ fontSize: 11, color: '#8a9088', marginTop: 4 }}>Member since {formatDate(details.customer.createdAt)}</div>
                  </div>
                  <button onClick={() => setSelectedId(null)} style={{ border: 0, background: 'transparent', color: '#8a9088', fontSize: 22, cursor: 'pointer', lineHeight: 1 }} aria-label="Close">×</button>
                </div>

                <div style={{ padding: 20 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 16 }}>
                    <Stat label="Orders" value={String(details.metrics.totalOrders)} />
                    <Stat label="Spent" value={money(details.metrics.totalSpent)} />
                    <Stat label="Avg order" value={money(details.metrics.averageOrderValue)} />
                  </div>

                  <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 12, padding: 14, marginBottom: 14 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12, color: '#5a6158' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Mail size={13} style={{ color: '#8a9088' }} /> {details.customer.email}</div>
                      {details.customer.phone && <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Phone size={13} style={{ color: '#8a9088' }} /> {details.customer.phone}</div>}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Calendar size={13} style={{ color: '#8a9088' }} /> Registered {formatDate(details.customer.createdAt)}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 4, fontWeight: 600, background: details.customer.accountStatus === 'active' ? '#E7EDE4' : '#F3E4E4', color: details.customer.accountStatus === 'active' ? '#244D3B' : '#8B2F2F' }}>
                          {details.customer.accountStatus === 'active' ? 'Active account' : 'Suspended account'}
                        </span>
                      </div>
                      {details.customer.addresses?.[0] && (
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}><MapPin size={13} style={{ color: '#8a9088', marginTop: 2 }} /> {details.customer.addresses[0].line1}, {details.customer.addresses[0].city}, {details.customer.addresses[0].state} {details.customer.addresses[0].postalCode}</div>
                      )}
                    </div>
                  </div>


                  <div style={{ display: 'flex', gap: 10, marginBottom: 18 }}>
                    <button
                      onClick={() => setConfirm({ customer: details.customer, nextStatus: details.customer.accountStatus === 'active' ? 'suspended' : 'active' })}
                      style={{ flex: 1, ...chipBtn, border: `1px solid ${details.customer.accountStatus === 'active' ? '#8B2F2F' : '#244D3B'}`, color: details.customer.accountStatus === 'active' ? '#8B2F2F' : '#244D3B', fontWeight: 600 }}
                    >
                      {details.customer.accountStatus === 'active' ? 'Suspend account' : 'Activate account'}
                    </button>
                  </div>

                  <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a9088', fontWeight: 600, marginBottom: 10 }}>Order history</div>
                  {details.orders.length === 0 ? (
                    <div style={{ fontSize: 12, color: '#8a9088', background: '#fff', border: '1px solid #E9E1D3', borderRadius: 12, padding: 18, textAlign: 'center' }}>
                      <ShoppingBag size={18} style={{ marginBottom: 6 }} /><div>No orders yet</div>
                    </div>
                  ) : details.orders.map((o) => (
                    <div key={o._id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '10px 12px', background: '#fff', border: '1px solid #E9E1D3', borderRadius: 10, marginBottom: 8, fontSize: 12 }}>
                      <div>
                        <div style={{ fontWeight: 600, color: '#292D28' }}>{o.orderNumber}</div>
                        <div style={{ fontSize: 10, color: '#8a9088' }}>{formatDate(o.createdAt)} · {o.orderStatus}</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: 600 }}>{money(o.totalAmount)}</div>
                        <div style={{ fontSize: 10, color: o.paymentStatus === 'Paid' ? '#244D3B' : o.paymentStatus === 'Refunded' ? '#4a3b8f' : '#8a6d1f' }}>{o.paymentStatus}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        message={confirm?.nextStatus === 'suspended'
          ? `Suspend "${confirm?.customer.name}"? They will be signed out of active sessions and cannot log in until reactivated.`
          : `Activate "${confirm?.customer.name}"? They will be able to log in again.`}
        confirmLabel={confirm?.nextStatus === 'suspended' ? 'Suspend' : 'Activate'}
        onConfirm={() => void applyStatus()}
        onCancel={() => setConfirm(null)}
      />
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 10, padding: '10px 12px' }}>
      <div style={{ fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#8a9088', fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 600, color: '#244D3B', marginTop: 2 }}>{value}</div>
    </div>
  )
}

function IconBtn({ title, onClick, danger, children }: { title: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button title={title} aria-label={title} onClick={onClick} style={{ border: '1px solid #E9E1D3', background: '#fff', borderRadius: 6, width: 26, height: 26, display: 'grid', placeItems: 'center', cursor: 'pointer', color: danger ? '#8B2F2F' : '#5a6158' }}>
      {children}
    </button>
  )
}

const chipBtn: React.CSSProperties = { border: '1px solid #E9E1D3', background: '#fff', color: '#5a6158', borderRadius: 8, padding: '7px 12px', fontSize: 12, cursor: 'pointer' }
const filterStyle: React.CSSProperties = { border: '1px solid #E9E1D3', borderRadius: 8, padding: '8px 10px', fontSize: 12, background: '#fff', color: '#5a6158' }

