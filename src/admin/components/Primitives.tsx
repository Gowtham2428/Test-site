import { type ReactNode } from 'react'

export function Pagination({ page, limit, total, onPage }: { page: number; limit: number; total: number; onPage: (p: number) => void }) {
  const totalPages = Math.max(1, Math.ceil(total / limit))
  if (totalPages <= 1) return null

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12, color: '#8a9088' }}>
      <span>Page {page} of {totalPages} · {total} items</span>
      <div style={{ display: 'flex', gap: 4 }}>
        <button
          style={paginationBtnStyle(page === 1)}
          onClick={() => onPage(page - 1)}
          disabled={page === 1}
        >
          ←
        </button>
        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
          const startPage = Math.max(1, Math.min(page - 2, totalPages - 4))
          const p = startPage + i
          if (p > totalPages) return null
          return (
            <button
              key={p}
              style={paginationBtnStyle(p === page)}
              onClick={() => onPage(p)}
            >
              {p}
            </button>
          )
        })}
        <button
          style={paginationBtnStyle(page === totalPages)}
          onClick={() => onPage(page + 1)}
          disabled={page === totalPages}
        >
          →
        </button>
      </div>
    </div>
  )
}

function paginationBtnStyle(active: boolean): React.CSSProperties {
  return {
    minWidth: 32,
    height: 32,
    border: active ? '1px solid #244D3B' : '1px solid #E9E1D3',
    background: active ? '#244D3B' : '#fff',
    color: active ? '#fff' : '#5a6158',
    borderRadius: 8,
    cursor: 'pointer',
    fontSize: 12,
    display: 'grid',
    placeItems: 'center',
    padding: '0 6px',
  }
}

export function EmptyState({ icon, title, sub }: { icon: ReactNode; title: string; sub?: string }) {
  return (
    <div style={{ textAlign: 'center', padding: '50px 20px', color: '#8a9088' }}>
      <div style={{ margin: '0 auto 16px', width: 56, height: 56, borderRadius: '50%', background: '#FAF9F5', display: 'grid', placeItems: 'center', fontSize: 24 }}>
        {icon}
      </div>
      <h3 style={{ margin: '0 0 6px', fontSize: 15, color: '#292D28' }}>{title}</h3>
      {sub && <p style={{ margin: 0, fontSize: 13 }}>{sub}</p>}
    </div>
  )
}

export function Spinner() {
  return (
    <div style={{ display: 'grid', placeItems: 'center', padding: '60px 0' }}>
      <div style={{
        width: 28, height: 28,
        border: '3px solid #E9E1D3',
        borderTopColor: '#244D3B',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite',
      }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}

export function Modal({ open, title, children, onClose, wide }: {
  open: boolean
  title: string
  children: ReactNode
  onClose: () => void
  wide?: boolean
}) {
  if (!open) return null
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(41,45,40,0.45)',
        zIndex: 200,
        display: 'grid',
        placeItems: 'center',
        padding: 20,
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: 16,
          width: '100%',
          maxWidth: wide ? 780 : 560,
          maxHeight: '88vh',
          overflowY: 'auto',
          border: '1px solid #E9E1D3',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 22px', borderBottom: '1px solid #E9E1D3' }}>
          <h3 style={{ margin: 0, fontSize: 16, color: '#244D3B', fontFamily: 'Playfair Display, serif' }}>{title}</h3>
          <button onClick={onClose} style={{ border: 0, background: 'transparent', fontSize: 20, color: '#8a9088', cursor: 'pointer' }} aria-label="Close">
            ×
          </button>
        </div>
        <div style={{ padding: 22 }}>{children}</div>
      </div>
    </div>
  )
}

export function ConfirmDialog({ open, message, confirmLabel = 'Confirm', onConfirm, onCancel }: {
  open: boolean
  message: string
  confirmLabel?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Modal open={open} title="Please confirm" onClose={onCancel}>
      <p style={{ color: '#5a6158', fontSize: 14, lineHeight: 1.6 }}>{message}</p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 24 }}>
        <button style={secondaryBtn} onClick={onCancel}>Cancel</button>
        <button style={{ ...primaryBtn, background: '#8B2F2F', borderColor: '#8B2F2F' }} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Modal>
  )
}

export const primaryBtn: React.CSSProperties = {
  border: '1px solid #244D3B',
  background: '#244D3B',
  color: '#fff',
  padding: '10px 18px',
  borderRadius: 8,
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  letterSpacing: '0.04em',
}

export const secondaryBtn: React.CSSProperties = {
  border: '1px solid #E9E1D3',
  background: '#fff',
  color: '#5a6158',
  padding: '10px 18px',
  borderRadius: 8,
  fontSize: 13,
  cursor: 'pointer',
}
