import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Download, TrendingUp, Wallet, Receipt, Percent, Users, Eye, ShoppingBag } from 'lucide-react'
import { api } from '../../lib/api'
import { KpiCard } from '../components/KpiCard'
import { BarChart } from '../components/Charts'
import { Spinner } from '../components/Primitives'

type Range = 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'year'
const RANGE_LABELS: Record<Range, string> = {
  today: 'Today', yesterday: 'Yesterday', '7d': 'Last 7 Days',
  '30d': 'Last 30 Days', '90d': 'Last 90 Days', year: 'This Year',
}

const money = (n: number | undefined | null) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`

const REPORTS: Array<{ type: string; label: string }> = [
  { type: 'sales', label: 'Sales' },
  { type: 'orders', label: 'Orders' },
  { type: 'products', label: 'Products' },
  { type: 'inventory', label: 'Inventory' },
  { type: 'customers', label: 'Customers' },
  { type: 'profit', label: 'Profit' },
]

export default function AnalyticsPage() {
  const [range, setRange] = useState<Range>('30d')
  const [loading, setLoading] = useState(true)
  const [profit, setProfit] = useState<any>(null)
  const [topProducts, setTopProducts] = useState<any[]>([])
  const [categoryRevenue, setCategoryRevenue] = useState<any[]>([])
  const [overview, setOverview] = useState<any>(null)
  const [exporting, setExporting] = useState('')

  const load = useCallback(() => {
    setLoading(true)
    const params = { range }
    Promise.all([
      api.admin.analytics.profit(params).then((r) => setProfit(r.data)).catch(() => setProfit(null)),
      api.admin.dashboard.topProducts(params).then((r) => setTopProducts(r.data || [])).catch(() => setTopProducts([])),
      api.admin.dashboard.sales(params).then((r) => setCategoryRevenue(r.data?.revenueByCategory || [])).catch(() => setCategoryRevenue([])),
      api.admin.dashboard.overview(params).then((r) => setOverview(r.data)).catch(() => setOverview(null)),
    ]).finally(() => setLoading(false))
  }, [range])

  useEffect(load, [load])

  const exportReport = async (type: string) => {
    if (exporting) return
    setExporting(type)
    try {
      await api.admin.report(type, `mipri-${type}-${new Date().toISOString().slice(0, 10)}.csv`, { range })
      toast.success(`${type} report downloaded`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed')
    } finally {
      setExporting('')
    }
  }

  const visitors = overview?.website
  const sales = overview?.sales

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 26, color: '#244D3B', margin: '0 0 4px' }}>Analytics & Reports</h1>
          <p style={{ color: '#8a9088', fontSize: 13, margin: 0 }}>Verified figures computed from your orders and traffic</p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(Object.keys(RANGE_LABELS) as Range[]).map((r) => (
            <button key={r} onClick={() => setRange(r)} style={{
              border: `1px solid ${range === r ? '#244D3B' : '#E9E1D3'}`,
              background: range === r ? '#244D3B' : '#fff',
              color: range === r ? '#fff' : '#5a6158',
              padding: '7px 14px', borderRadius: 7, fontSize: 12, cursor: 'pointer',
            }}>{RANGE_LABELS[r]}</button>
          ))}
        </div>
      </div>

      {loading ? <Spinner /> : (
        <>
          <h3 style={sectionHeading}>Revenue & Profit</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 14, marginBottom: 24 }}>
            <KpiCard label="Gross Sales" value={money(profit?.grossSales)} icon={<Wallet size={15} />} />
            <KpiCard label="Discounts" value={money(profit?.discounts)} color="#8a9088" icon={<Percent size={15} />} />
            <KpiCard label="Net Sales" value={money(profit?.netSales)} color="#5a7a63" icon={<Receipt size={15} />} />
            <KpiCard label="COGS" value={money(profit?.cogs)} color="#8B2F2F" icon={<Receipt size={15} />} />
            <KpiCard label="Gross Profit" value={money(profit?.grossProfit)} color="#244D3B" sub={`${profit?.grossProfitMargin ?? 0}% margin`} icon={<TrendingUp size={15} />} />
            <KpiCard label="Orders" value={profit?.ordersCount ?? 0} color="#A5B59A" icon={<ShoppingBag size={15} />} />
          </div>

          <h3 style={sectionHeading}>Traffic & Orders</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 14, marginBottom: 24 }}>
            <KpiCard label="Visitors" value={visitors?.visitorsInWindow ?? 0} icon={<Users size={15} />} />
            <KpiCard label="New Visitors" value={visitors?.newVisitors ?? 0} color="#5a7a63" icon={<Users size={15} />} />
            <KpiCard label="Returning" value={visitors?.returningVisitors ?? 0} color="#A5B59A" icon={<Users size={15} />} />
            <KpiCard label="Page Views" value={visitors?.pageViews ?? 0} color="#8a9088" icon={<Eye size={15} />} />
            <KpiCard label="Revenue" value={money(sales?.totalRevenue)} color="#244D3B" icon={<Wallet size={15} />} />
            <KpiCard label="Avg Order Value" value={money(sales?.averageOrderValue)} color="#8a9088" icon={<Receipt size={15} />} />
          </div>


          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 20, marginBottom: 24 }}>
            <div style={cardStyle}>
              <h3 style={cardTitle}>Category Performance</h3>
              {categoryRevenue.length ? (
                <BarChart data={categoryRevenue.map((c: any) => ({ label: c.category, revenue: c.revenue }))} labelKey="label" valueKey="revenue" />
              ) : <div style={emptyStyle}>No category sales in this period</div>}
            </div>
            <div style={cardStyle}>
              <h3 style={cardTitle}>Top Products</h3>
              {topProducts.length ? topProducts.slice(0, 6).map((p: any) => (
                <div key={p.productId} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 0', borderBottom: '1px solid #f0ede4', fontSize: 12 }}>
                  <span style={{ color: '#292D28', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.rank}. {p.name}</span>
                  <span style={{ color: '#244D3B', fontWeight: 600, whiteSpace: 'nowrap' }}>{money(p.totalRevenue)}</span>
                </div>
              )) : <div style={emptyStyle}>No product sales yet</div>}
            </div>
          </div>

          <div style={cardStyle}>
            <h3 style={cardTitle}>Export Reports (CSV)</h3>
            <p style={{ fontSize: 12, color: '#8a9088', margin: '0 0 14px' }}>Figures match the dashboard calculations above. Date-range filtered reports use the selected range.</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {REPORTS.map((r) => (
                <button
                  key={r.type}
                  onClick={() => void exportReport(r.type)}
                  disabled={Boolean(exporting)}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    border: '1px solid #E9E1D3', background: '#fff', color: '#5a6158',
                    borderRadius: 8, padding: '8px 14px', fontSize: 12,
                    cursor: exporting ? 'wait' : 'pointer', opacity: exporting && exporting !== r.type ? 0.5 : 1,
                  }}
                >
                  <Download size={13} /> {exporting === r.type ? 'Exporting…' : r.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

const sectionHeading: React.CSSProperties = { fontFamily: 'Playfair Display, serif', fontSize: 14, color: '#244D3B', margin: '0 0 12px' }
const cardStyle: React.CSSProperties = { background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 22 }
const cardTitle: React.CSSProperties = { fontFamily: 'Playfair Display, serif', fontSize: 15, color: '#244D3B', margin: '0 0 14px' }
const emptyStyle: React.CSSProperties = { textAlign: 'center', padding: '30px 0', color: '#8a9088', fontSize: 13 }

