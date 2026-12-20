import { type ReactNode } from 'react'

export function KpiCard({ label, value, sub, color = '#244D3B', icon }: {
  label: string
  value: string | number
  sub?: string
  color?: string
  icon?: ReactNode
}) {
  return (
    <div style={{
      background: '#fff',
      border: '1px solid #E9E1D3',
      borderRadius: 14,
      padding: '20px 18px',
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      minHeight: 110,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.14em', color: '#8a9088', fontWeight: 600 }}>
          {label}
        </span>
        {icon && (
          <span style={{ width: 30, height: 30, borderRadius: 8, background: color + '18', color, display: 'grid', placeItems: 'center' }}>
            {icon}
          </span>
        )}
      </div>
      <div style={{ fontSize: 30, fontWeight: 500, color, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>
        {value}
      </div>
      {sub && <span style={{ fontSize: 11, color: '#8a9088' }}>{sub}</span>}
    </div>
  )
}
