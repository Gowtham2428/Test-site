import { useEffect, useState } from 'react'
import { Users, Eye, RefreshCw, Package, AlertTriangle } from 'lucide-react'
import { api } from '../../lib/api'
import { KpiCard } from '../components/KpiCard'
import { LineChart, BarChart, DonutChart } from '../components/Charts'
import { Spinner } from '../components/Primitives'

type Range = 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'year'

const RANGE_LABELS: Record<Range, string> = {
  today: 'Today', yesterday: 'Yesterday', '7d': 'Last 7 Days',
  '30d': 'Last 30 Days', '90d': 'Last 90 Days', year: 'This Year',
}

/** Wraps a request so one failed endpoint does not blank the whole dashboard. */
function settle<T>(promise: Promise<T>): Promise<T | null> {
  return promise.catch(() => null)
}

export default function DashboardPage() {
  const [range, setRange] = useState<Range>('30d')
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [reloadToken, setReloadToken] = useState(0)
  const [overview, setOverview] = useState<any>(null)
  const [sales, setSales] = useState<any>(null)
  const [traffic, setTraffic] = useState<any>(null)
  const [topProducts, setTopProducts] = useState<any[]>([])
  const [activity, setActivity] = useState<any>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setFailed(false)
    const params = { range }
    Promise.all([
      settle(api.admin.dashboard.overview(params).then((r) => r.data)),
      settle(api.admin.dashboard.sales(params).then((r) => r.data)),
      settle(api.admin.dashboard.traffic(params).then((r) => r.data)),
      settle(api.admin.dashboard.topProducts(params).then((r) => r.data)),
      settle(api.admin.dashboard.recentActivity().then((r) => r.data)),
    ]).then(([ov, sa, tr, tp, ac]) => {
      if (cancelled) return
      setOverview(ov)
      setSales(sa)
      setTraffic(tr)
      setTopProducts(Array.isArray(tp) ? tp : [])
      setActivity(ac)
      // Core metrics failed to load at all → show a retry state instead of zeros.
      if (!ov && !sa) setFailed(true)
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [range, reloadToken])

  const kpis = overview?.website
  const productKpis = overview?.products

  const chartData = (sales?.timeseries || []).map((d: any) => ({ date: d.date, value: d.revenue }))
  const ordersByStatus = sales?.statusDistribution || {}
  const totalOrders = Object.values(ordersByStatus).reduce((sum: number, v) => sum + Number(v || 0), 0)
  const donutSegments = [
    { label: 'Pending', value: ordersByStatus.Pending || 0, color: '#E9E1D3' },
    { label: 'Confirmed', value: ordersByStatus.Confirmed || 0, color: '#A5B59A' },
    { label: 'Processing', value: ordersByStatus.Processing || 0, color: '#7a8a6e' },
    { label: 'Shipped', value: ordersByStatus.Shipped || 0, color: '#5a7a63' },
    { label: 'Delivered', value: ordersByStatus.Delivered || 0, color: '#244D3B' },
    { label: 'Cancelled', value: ordersByStatus.Cancelled || 0, color: '#8B2F2F' },
  ].filter((s) => s.value > 0)
  const categoryChart = sales?.revenueByCategory?.map((c: any) => ({ label: c.category, revenue: c.revenue })) || []
  const deliveredPercent = totalOrders > 0 ? `${Math.round(((ordersByStatus.Delivered || 0) / totalOrders) * 100)}%` : '0%'

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 26, color: '#244D3B', margin: 0 }}>Business Overview</h1>
          <p style={{ color: '#8a9088', fontSize: 13, margin: '4px 0 0' }}>Real-time store performance at a glance</p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(Object.keys(RANGE_LABELS) as Range[]).map((r) => (
            <button key={r} onClick={() => setRange(r)} style={{
              border: `1px solid ${range === r ? '#244D3B' : '#E9E1D3'}`,
              background: range === r ? '#244D3B' : '#fff',
              color: range === r ? '#fff' : '#5a6158',
              padding: '7px 14px', borderRadius: 7, fontSize: 12, cursor: 'pointer',
            }}>
              {RANGE_LABELS[r]}
            </button>
          ))}
        </div>
      </div>

      {loading ? <Spinner /> : failed ? (
        <div style={{ ...cardStyle, textAlign: 'center', padding: '50px 20px' }}>
          <AlertTriangle size={28} style={{ color: '#C47A28', marginBottom: 12 }} />
          <h3 style={{ margin: '0 0 6px', fontSize: 15, color: '#292D28' }}>Could not load dashboard data</h3>
          <p style={{ margin: '0 0 18px', fontSize: 13, color: '#8a9088' }}>The backend may be unavailable or the request failed.</p>
          <button onClick={() => setReloadToken((n) => n + 1)} style={{ border: '1px solid #244D3B', background: '#244D3B', color: '#fff', padding: '9px 18px', borderRadius: 8, fontSize: 12, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 14, marginBottom: 18 }}>
            <KpiCard label="Total Visitors" value={kpis?.totalVisitors ?? 0} icon={<Users size={15} />} />
            <KpiCard label="New Visitors" value={kpis?.newVisitors ?? 0} color="#5a7a63" sub={RANGE_LABELS[range]} icon={<Users size={15} />} />
            <KpiCard label="Returning" value={kpis?.returningVisitors ?? 0} color="#A5B59A" icon={<Users size={15} />} />
            <KpiCard label="Today's Visitors" value={kpis?.todayVisitors ?? 0} color="#E9E1D3" icon={<Eye size={15} />} />
            <KpiCard label="Page Views" value={kpis?.pageViews ?? 0} color="#8a9088" sub={RANGE_LABELS[range]} icon={<Eye size={15} />} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 14, marginBottom: 24 }}>
            <KpiCard label="Total Products" value={productKpis?.total ?? 0} icon={<Package size={15} />} />
            <KpiCard label="Active Products" value={productKpis?.active ?? 0} color="#5a7a63" icon={<Package size={15} />} />
            <KpiCard label="Out of Stock" value={productKpis?.outOfStock ?? 0} color="#8B2F2F" icon={<AlertTriangle size={15} />} />
            <KpiCard label="Low Stock" value={productKpis?.lowStock ?? 0} color="#C47A28" icon={<AlertTriangle size={15} />} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, marginBottom: 24 }}>
            <div style={cardStyle}>
              <h3 style={cardTitle}>Revenue Over Time</h3>
              {chartData.length ? <LineChart series={[{ name: 'Revenue', color: '#244D3B', data: chartData }]} /> : <div style={emptyStyle}>No revenue data for this period</div>}
            </div>
            <div style={cardStyle}>
              <h3 style={cardTitle}>Order Status</h3>
              {donutSegments.length ? <DonutChart segments={donutSegments} centerLabel={deliveredPercent} centerSublabel="DELIVERED" /> : <div style={emptyStyle}>No orders yet</div>}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 24 }}>
            <div style={cardStyle}>
              <h3 style={cardTitle}>Visitor Traffic</h3>
              {(traffic?.timeseries || []).length ? (
                <LineChart
                  height={220}
                  series={[
                    { name: 'Page Views', color: '#244D3B', data: traffic.timeseries.map((d: any) => ({ date: d.date, value: d.pageViews })) },
                    { name: 'Product Views', color: '#A5B59A', data: traffic.timeseries.map((d: any) => ({ date: d.date, value: d.productViews })) },
                  ]}
                />
              ) : <div style={emptyStyle}>No traffic data yet</div>}
            </div>
            <div style={cardStyle}>
              <h3 style={cardTitle}>Revenue by Category</h3>
              {categoryChart.length ? <BarChart data={categoryChart} labelKey="label" valueKey="revenue" /> : <div style={emptyStyle}>No category revenue yet</div>}
            </div>
          </div>

          <div style={cardStyle}>
            <h3 style={cardTitle}>Best-Selling Products</h3>
            {topProducts.length ? (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #E9E1D3', color: '#8a9088', fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                    <th style={th}>#</th>
                    <th style={th}>Product</th>
                    <th style={{ ...th, textAlign: 'right' }}>Units</th>
                    <th style={{ ...th, textAlign: 'right' }}>Revenue</th>
                    <th style={{ ...th, textAlign: 'right' }}>Gross Profit</th>
                    <th style={{ ...th, textAlign: 'right' }}>Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {topProducts.map((p: any) => (
                    <tr key={p.productId} style={{ borderBottom: '1px solid #f0ede4' }}>
                      <td style={td}>{p.rank}</td>
                      <td style={td}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <img src={p.image} alt="" style={{ width: 36, height: 36, objectFit: 'cover', borderRadius: 6 }} />
                          <div>
                            <div style={{ fontWeight: 600, color: '#292D28' }}>{p.name}</div>
                            {p.isLowStock && <span style={{ fontSize: 10, color: '#C47A28' }}>Low stock ({p.stock})</span>}
                          </div>
                        </div>
                      </td>
                      <td style={{ ...td, textAlign: 'right' }}>{p.unitsSold}</td>
                      <td style={{ ...td, textAlign: 'right', color: '#244D3B', fontWeight: 600 }}>₹{p.totalRevenue.toLocaleString('en-IN')}</td>
                      <td style={{ ...td, textAlign: 'right', color: p.grossProfit > 0 ? '#5a7a63' : '#8B2F2F' }}>₹{p.grossProfit.toLocaleString('en-IN')}</td>
                      <td style={{ ...td, textAlign: 'right' }}>{p.stock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <div style={emptyStyle}>No sales data yet</div>}
          </div>


          {activity && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20, marginTop: 20 }}>
              <div style={cardStyle}>
                <h3 style={cardTitle}>Recent Orders</h3>
                {(activity.recentOrders || []).map((o: any) => (
                  <div key={o._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 0', borderBottom: '1px solid #f0ede4', fontSize: 13, gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 600, color: '#244D3B' }}>{o.orderNumber}</div>
                      <div style={{ color: '#8a9088', fontSize: 11 }}>{new Date(o.createdAt).toLocaleDateString('en-IN')} · {o.shippingAddress?.name || 'Customer'}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 600, fontSize: 12 }}>₹{(o.totalAmount ?? 0).toLocaleString('en-IN')}</div>
                      <div style={{ fontSize: 10, color: o.orderStatus === 'Delivered' ? '#5a7a63' : o.orderStatus === 'Cancelled' ? '#8B2F2F' : '#8a9088' }}>{o.orderStatus}</div>
                    </div>
                  </div>
                ))}
                {!(activity.recentOrders || []).length && <div style={emptyStyle}>No orders yet</div>}
              </div>

              <div style={cardStyle}>
                <h3 style={cardTitle}>Low-Stock Alerts</h3>
                {(activity.lowStockAlerts || []).map((p: any) => (
                  <div key={p._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 0', borderBottom: '1px solid #f0ede4', fontSize: 13, gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{p.name}</div>
                      <div style={{ fontSize: 11, color: '#8a9088' }}>{p.sku}</div>
                    </div>
                    <span style={{
                      fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 4,
                      background: p.stock === 0 ? '#FDE8E8' : '#FFF3E0',
                      color: p.stock === 0 ? '#8B2F2F' : '#C47A28',
                    }}>
                      {p.stock === 0 ? 'Out of stock' : `${p.stock} left`}
                    </span>
                  </div>
                ))}
                {!(activity.lowStockAlerts || []).length && <div style={emptyStyle}>All products are adequately stocked</div>}
              </div>

              <div style={cardStyle}>
                <h3 style={cardTitle}>New Customers</h3>
                {(activity.recentUsers || []).map((u: any) => (
                  <div key={u._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 0', borderBottom: '1px solid #f0ede4', fontSize: 13, gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{u.name}</div>
                      <div style={{ fontSize: 11, color: '#8a9088' }}>{u.email}</div>
                    </div>
                    <span style={{ fontSize: 10, color: '#8a9088' }}>{new Date(u.createdAt).toLocaleDateString('en-IN')}</span>
                  </div>
                ))}
                {!(activity.recentUsers || []).length && <div style={emptyStyle}>No customers yet</div>}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

const cardStyle: React.CSSProperties = {
  background: '#fff',
  border: '1px solid #E9E1D3',
  borderRadius: 14,
  padding: 22,
}

const cardTitle: React.CSSProperties = {
  fontFamily: 'Playfair Display, serif',
  fontSize: 15,
  color: '#244D3B',
  margin: '0 0 16px',
}

const th: React.CSSProperties = { textAlign: 'left', padding: '8px' }
const td: React.CSSProperties = { padding: '10px 8px' }
const emptyStyle: React.CSSProperties = { textAlign: 'center', padding: '30px 0', color: '#8a9088', fontSize: 13 }

