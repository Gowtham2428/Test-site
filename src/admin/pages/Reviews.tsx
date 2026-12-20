import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Star, Check, EyeOff, Trash2, RefreshCw, MessageSquare } from 'lucide-react'
import { api } from '../../lib/api'
import { ConfirmDialog, EmptyState, Spinner } from '../components/Primitives'

type Review = {
  _id: string
  rating: number
  title?: string
  comment: string
  verifiedPurchase: boolean
  isApproved: boolean
  createdAt?: string
  user?: { name?: string; email?: string }
  product?: { _id?: string; name?: string; slug?: string }
}

type StatusTab = 'pending' | 'published' | 'all'

function formatDate(value?: string): string {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

function Stars({ rating }: { rating: number }) {
  return (
    <span style={{ display: 'inline-flex', gap: 1 }} aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={12} fill={n <= rating ? '#C9A227' : 'none'} stroke={n <= rating ? '#C9A227' : '#cfc9b8'} />
      ))}
    </span>
  )
}

export default function ReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([])
  const [counts, setCounts] = useState({ pending: 0, published: 0, total: 0 })
  const [tab, setTab] = useState<StatusTab>('pending')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<Review | null>(null)

  const load = useCallback((status: StatusTab) => {
    setLoading(true)
    setError('')
    api.admin.reviews(status === 'all' ? undefined : { status })
      .then((r) => {
        setReviews(r.data || [])
        setCounts((r as any).counts || { pending: 0, published: 0, total: 0 })
      })
      .catch((err) => { setError(err instanceof Error ? err.message : 'Unable to load reviews'); setReviews([]) })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load(tab) }, [tab, load])

  const moderate = async (review: Review, approve: boolean) => {
    setBusyId(review._id)
    try {
      await api.admin.moderateReview(review._id, approve ? 'approved' : 'rejected')
      toast.success(approve ? 'Review published to storefront' : 'Review hidden from storefront')
      load(tab)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to moderate review')
    } finally {
      setBusyId('')
    }
  }

  const remove = async () => {
    if (!confirmDelete) return
    setBusyId(confirmDelete._id)
    try {
      await api.admin.deleteReview(confirmDelete._id)
      toast.success('Review deleted')
      setConfirmDelete(null)
      load(tab)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete review')
    } finally {
      setBusyId('')
    }
  }

  const tabs: Array<{ key: StatusTab; label: string; count: number }> = [
    { key: 'pending', label: 'Pending', count: counts.pending },
    { key: 'published', label: 'Published', count: counts.published },
    { key: 'all', label: 'All', count: counts.total },
  ]

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 26, color: '#244D3B', margin: '0 0 4px' }}>Reviews</h1>
          <p style={{ color: '#8a9088', fontSize: 13, margin: 0 }}>Approve, hide or delete customer reviews</p>
        </div>
        <button onClick={() => load(tab)} title="Refresh" style={{ ...chipBtn, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      <div style={{ display: 'flex', gap: 4, marginBottom: 18, borderBottom: '1px solid #E9E1D3' }}>
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} style={{
            border: 0, background: 'transparent', padding: '10px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
            color: tab === t.key ? '#244D3B' : '#8a9088',
            borderBottom: tab === t.key ? '2px solid #244D3B' : '2px solid transparent',
            marginBottom: -1,
          }}>
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      {loading ? (
        <Spinner />
      ) : error ? (
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 40, textAlign: 'center', color: '#8B2F2F', fontSize: 13 }}>
          {error}
          <div style={{ marginTop: 12 }}><button onClick={() => load(tab)} style={{ ...chipBtn, border: '1px solid #244D3B', color: '#244D3B' }}>Try again</button></div>
        </div>
      ) : reviews.length === 0 ? (
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 28 }}>
          <EmptyState icon={<MessageSquare size={22} />} title={tab === 'pending' ? 'No pending reviews' : tab === 'published' ? 'No published reviews' : 'No reviews yet'} sub="Reviews submitted by customers will appear here." />
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {reviews.map((r) => (
            <article key={r._id} style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 18, opacity: busyId === r._id ? 0.55 : 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <Stars rating={r.rating} />
                    <span style={{ fontWeight: 600, color: '#292D28', fontSize: 13 }}>{r.user?.name || 'Customer'}</span>
                    {r.verifiedPurchase && <span style={{ fontSize: 10, color: '#244D3B', background: '#E7EDE4', padding: '2px 6px', borderRadius: 4, fontWeight: 600 }}>Verified purchase</span>}
                    <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 4, fontWeight: 600, background: r.isApproved ? '#E7EDE4' : '#F5EFD8', color: r.isApproved ? '#244D3B' : '#8a6d1f' }}>
                      {r.isApproved ? 'Published' : 'Pending'}
                    </span>
                  </div>
                  {r.title && <div style={{ fontWeight: 600, color: '#292D28', fontSize: 13, marginTop: 8 }}>{r.title}</div>}
                  <p style={{ color: '#5a6158', fontSize: 13, lineHeight: 1.6, margin: '6px 0' }}>{r.comment}</p>
                  <div style={{ fontSize: 11, color: '#8a9088' }}>
                    On <strong style={{ color: '#244D3B' }}>{r.product?.name || 'a product'}</strong> · {formatDate(r.createdAt)}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                  {!r.isApproved ? (
                    <ActionBtn title="Approve & publish" onClick={() => void moderate(r, true)} tone="primary"><Check size={13} /></ActionBtn>
                  ) : (
                    <ActionBtn title="Hide from storefront" onClick={() => void moderate(r, false)}><EyeOff size={13} /></ActionBtn>
                  )}
                  <ActionBtn title="Delete permanently" onClick={() => setConfirmDelete(r)} tone="danger"><Trash2 size={13} /></ActionBtn>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        message={`Permanently delete this ${confirmDelete?.rating}-star review by "${confirmDelete?.user?.name || 'Customer'}"? This cannot be undone and will update the product rating.`}
        confirmLabel="Delete review"
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  )
}

function ActionBtn({ title, onClick, tone, children }: { title: string; onClick: () => void; tone?: 'primary' | 'danger'; children: React.ReactNode }) {
  return (
    <button title={title} aria-label={title} onClick={onClick} style={{
      border: tone === 'primary' ? '1px solid #244D3B' : tone === 'danger' ? '1px solid #E9E1D3' : '1px solid #E9E1D3',
      background: tone === 'primary' ? '#244D3B' : '#fff',
      color: tone === 'primary' ? '#fff' : tone === 'danger' ? '#8B2F2F' : '#5a6158',
      borderRadius: 7, height: 30, minWidth: 30, padding: '0 8px',
      display: 'grid', placeItems: 'center', cursor: 'pointer',
    }}>
      {children}
    </button>
  )
}

const chipBtn: React.CSSProperties = { border: '1px solid #E9E1D3', background: '#fff', color: '#5a6158', borderRadius: 8, padding: '7px 12px', fontSize: 12, cursor: 'pointer' }

