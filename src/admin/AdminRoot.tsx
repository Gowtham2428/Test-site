import { Component, useEffect, useState, type ReactNode } from 'react'
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { Leaf, LayoutDashboard, Package, Layers, Tag, ShoppingCart, Users, Star, BarChart3, Settings, Menu, X, LogOut, ChevronLeft, ChevronRight } from 'lucide-react'
import { api, backendConfigured } from '../lib/api'
import DashboardPage from './pages/Dashboard'
import ProductsPage from './pages/Products'
import CategoriesPage from './pages/Categories'
import InventoryPage from './pages/Inventory'
import OffersPage from './pages/Offers'
import OrdersPage from './pages/Orders'
import CustomersPage from './pages/Customers'
import ReviewsPage from './pages/Reviews'
import AnalyticsPage from './pages/Analytics'
import SettingsPage from './pages/Settings'

type AdminUser = { name: string; email: string; role: string }

/** Keeps a crashing page from taking down the whole admin shell. */
class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error('Admin page crashed:', error)
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 40, textAlign: 'center' }}>
          <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 18, color: '#244D3B', margin: '0 0 8px' }}>Something went wrong</h2>
          <p style={{ color: '#5a6158', fontSize: 13, margin: '0 0 18px' }}>This page hit an unexpected error. Your other admin pages are unaffected.</p>
          <button
            onClick={() => this.setState({ error: null })}
            style={{ border: '1px solid #244D3B', background: '#244D3B', color: '#fff', padding: '9px 18px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
          >
            Try again
          </button>
        </div>
      )
    }
    return this.props.children
  }
}


const NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/categories', label: 'Categories', icon: Layers },
  { to: '/admin/inventory', label: 'Inventory', icon: ShoppingCart },
  { to: '/admin/offers', label: 'Offers & Discounts', icon: Tag },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/reviews', label: 'Reviews', icon: Star },
  { to: '/admin/analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { to: '/admin/settings', label: 'Store Settings', icon: Settings },
]

function AdminRoot() {
  const [user, setUser] = useState<AdminUser | null>(null)
  const [checking, setChecking] = useState(true)
  const [authError, setAuthError] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileSidebar, setMobileSidebar] = useState(false)
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)')
    const close = () => setMobileSidebar(false)
    desktop.addEventListener('change', close)
    return () => desktop.removeEventListener('change', close)
  }, [])
  const navigate = useNavigate()

  const redirectToLogin = () => navigate(`/login?next=${encodeURIComponent(window.location.pathname)}`, { replace: true })

  useEffect(() => {
    if (!backendConfigured) { setChecking(false); return }
    // The shared API client already retries /auth/me after a 401.
    api.auth.me()
      .then((res) => setUser((res.data as any).user))
      .catch((err) => {
        setUser(null)
        setAuthError(err instanceof Error ? err.message : 'Your session has expired')
      })
      .finally(() => setChecking(false))
  }, [])

  const logout = async () => {
    try { await api.auth.logout() } catch {}
    window.dispatchEvent(new Event('mipri-auth-sync'))
    navigate('/login')
  }

  if (checking) {
    return (
      <div style={wrapperStyle}>
        <div style={{ display: 'grid', placeItems: 'center', height: '100vh', color: '#8a9088', fontSize: 14 }}>
          Loading admin panel…
        </div>
      </div>
    )
  }

  if (!user || user.role !== 'admin') {
    return (
      <div style={wrapperStyle}>
        <div style={{ display: 'grid', placeItems: 'center', height: '100vh', textAlign: 'center', padding: 40 }}>
          <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 16, padding: '40px 48px', maxWidth: 400 }}>
            <div style={{ margin: '0 auto 16px', width: 56, height: 56, borderRadius: '50%', background: '#E7EDE4', display: 'grid', placeItems: 'center' }}>
              <Leaf size={24} style={{ color: '#244D3B' }} />
            </div>
            <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 22, color: '#244D3B', margin: '0 0 12px' }}>
              {user ? 'Admin access required' : 'Please sign in'}
            </h1>
            <p style={{ color: '#5a6158', fontSize: 14, lineHeight: 1.6, margin: '0 0 24px' }}>
              {!backendConfigured
                ? 'Connect the backend (VITE_API_URL) to use the admin panel.'
                : user
                  ? 'This account does not have administrator permissions.'
                  : authError || 'Sign in with an admin account to manage the store.'}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button onClick={redirectToLogin} style={primaryBtnStyle}>Sign in</button>
              <button onClick={() => navigate('/')} style={secondaryBtnStyle}>Back to store</button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const currentPath = window.location.pathname

  return (
    <div style={wrapperStyle} className="admin-shell">
      <style>{adminGlobalCss}</style>

      {mobileSidebar && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 90 }} onClick={() => setMobileSidebar(false)} />
      )}

      <aside id="admin-navigation" className={mobileSidebar ? 'drawer-open' : ''}
        onKeyDown={event => {
          if (event.key === 'Escape' && mobileSidebar) {
            setMobileSidebar(false)
            document.querySelector<HTMLButtonElement>('.admin-mobile-toggle')?.focus()
          }
        }} style={{
        ...sidebarStyle,
        width: mobileSidebar ? 260 : sidebarOpen ? 240 : 72,
        position: 'fixed',
        left: 0, top: 0, bottom: 0,
        zIndex: 100,
        transition: 'width 0.2s, transform 0.2s',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '20px 16px 18px', borderBottom: '1px solid #E9E1D3' }}>
          <span style={{ width: 34, height: 34, borderRadius: '50%', background: '#244D3B', color: '#FAF9F5', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <Leaf size={17} />
          </span>
          {sidebarOpen && (
            <div style={{ overflow: 'hidden', whiteSpace: 'nowrap' }}>
              <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 15, color: '#244D3B', fontWeight: 600 }}>Mipri Nature</div>
              <div style={{ fontSize: 9, color: '#8a9088', textTransform: 'uppercase', letterSpacing: '0.14em' }}>Admin Console</div>
            </div>
          )}
        </div>

        {mobileSidebar && <button autoFocus className="drawer-close" onClick={() => setMobileSidebar(false)}>Close menu ×</button>}
        <nav aria-label="Admin navigation" style={{ flex: 1, overflowY: 'auto', padding: '12px 8px' }}>
          {NAV_ITEMS.map((item) => {
            const active = item.end ? currentPath === item.to : currentPath === item.to || currentPath.startsWith(item.to + '/')
            return (
              <button
                key={item.to}
                onClick={() => { navigate(item.to); setMobileSidebar(false) }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 11, width: '100%',
                  padding: '10px 12px', borderRadius: 9, border: 0,
                  background: active ? '#E7EDE4' : 'transparent',
                  color: active ? '#244D3B' : '#5a6158',
                  fontSize: 13, fontWeight: active ? 600 : 400,
                  cursor: 'pointer', marginBottom: 3,
                  justifyContent: sidebarOpen ? 'flex-start' : 'center',
                  transition: 'background 0.15s',
                }}
              >
                <item.icon size={17} style={{ flexShrink: 0 }} />
                {sidebarOpen && item.label}
              </button>
            )
          })}
        </nav>

        <div style={{ padding: '14px 10px', borderTop: '1px solid #E9E1D3' }}>
          <button onClick={logout} style={{
            display: 'flex', alignItems: 'center', gap: 9, border: 0, background: 'transparent',
            color: '#8a9088', fontSize: 12, cursor: 'pointer', padding: '8px 12px', borderRadius: 8,
            justifyContent: sidebarOpen ? 'flex-start' : 'center',
          }}>
            <LogOut size={15} />
            {sidebarOpen && 'Log out'}
          </button>
        </div>
      </aside>


      <div className="admin-content" style={{
        marginLeft: sidebarOpen ? 240 : 72,
        transition: 'margin 0.2s',
        minHeight: '100vh',
        display: 'flex', flexDirection: 'column',
      }}>
        <header style={{
          background: '#fff', borderBottom: '1px solid #E9E1D3',
          height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0 24px', position: 'sticky', top: 0, zIndex: 50, gap: 16,
        }} className="admin-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              style={{ border: 0, background: 'transparent', color: '#5a6158', cursor: 'pointer', padding: 6 }}
              aria-label="Toggle sidebar"
            >
              {sidebarOpen ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
            </button>
            <button
              aria-label="Open admin menu" aria-expanded={mobileSidebar} aria-controls="admin-navigation"
              onClick={() => { setSidebarOpen(true); setMobileSidebar(true) }}
              style={{ border: 0, background: 'transparent', color: '#5a6158', cursor: 'pointer', padding: 6, display: 'none' }}
              className="admin-mobile-toggle"
            >
              <Menu size={18} />
            </button>
            <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 17, color: '#244D3B' }}>
              {NAV_ITEMS.find((n) => n.end ? currentPath === n.to : currentPath.startsWith(n.to))?.label ?? 'Dashboard'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#E9E1D3', color: '#244D3B', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 600 }}>
                {user.name?.[0]?.toUpperCase()}
              </div>
              <div style={{ lineHeight: 1.2 }} className="admin-user-meta">
                <div style={{ fontSize: 12, fontWeight: 600, color: '#292D28' }}>{user.name}</div>
                <div style={{ fontSize: 10, color: '#8a9088' }}>Administrator</div>
              </div>
            </div>
          </div>
        </header>

        <main style={{ flex: 1, padding: 28 }} className="admin-main">
          <ErrorBoundary>
            <Routes>
              <Route index element={<DashboardPage />} />
              <Route path="products" element={<ProductsPage />} />
              <Route path="categories" element={<CategoriesPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="offers" element={<OffersPage />} />
              <Route path="orders" element={<OrdersPage />} />
              <Route path="customers" element={<CustomersPage />} />
              <Route path="reviews" element={<ReviewsPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Routes>
          </ErrorBoundary>
        </main>
      </div>

      <div style={{ display: 'none' }}><X /></div>
    </div>
  )
}

const primaryBtnStyle: React.CSSProperties = {
  border: '1px solid #244D3B', background: '#244D3B', color: '#fff',
  padding: '10px 20px', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer',
}

const secondaryBtnStyle: React.CSSProperties = {
  border: '1px solid #E9E1D3', background: '#fff', color: '#5a6158',
  padding: '10px 20px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
}

const wrapperStyle: React.CSSProperties = {
  fontFamily: "'DM Sans', sans-serif",
  color: '#292D28',
  background: '#FAF9F5',
  minHeight: '100vh',
}

const sidebarStyle: React.CSSProperties = {
  background: '#fff',
  borderRight: '1px solid #E9E1D3',
  display: 'flex',
  flexDirection: 'column',
}

const adminGlobalCss = `
* { box-sizing: border-box; }
.admin-mobile-toggle { display: none !important; }

/* Accessible keyboard focus for every interactive element */
button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, a:focus-visible, [role="button"]:focus-visible {
  outline: 2px solid #244D3B;
  outline-offset: 2px;
}
button:not(:disabled) { transition: background 0.15s ease, border-color 0.15s ease, opacity 0.15s ease; }
button:not(:disabled):active { transform: translateY(1px); }
button:disabled { cursor: not-allowed; }

/* No horizontal scrolling: wide tables scroll inside their own container */
.admin-shell { overflow-x: clip; }
.admin-content, .admin-main * { min-width: 0; }
.admin-main div:has(> table) { overflow-x: auto; max-width: 100%; }
.drawer-close { background: white; border: 0; color: #244d3b; font-size: 16px; text-align: left; padding: 14px 20px; }
.admin-main { min-width: 0; }
.admin-table-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }

@media (max-width: 1023px) {
  .admin-content { margin-left: 0 !important; }
  #admin-navigation:not(.drawer-open) { transform: translateX(-100%); visibility: hidden; }
  #admin-navigation nav button { font-size: 16px !important; min-height: 46px; }
  .admin-header button[aria-label="Toggle sidebar"] { display:none; }
  .admin-mobile-toggle { display: grid !important; place-items:center; width:44px; height:44px; }
  .admin-search { display: none !important; }
  .admin-main { padding: 14px !important; }
  .admin-user-meta { display: none !important; }
}
@media (min-width: 1024px) {
  .admin-search { display: block !important; }
}
@media (max-width: 767px) {
  .admin-main [style*="grid-template-columns"]:not([style*="repeat(auto-fill"]) { grid-template-columns: minmax(0,1fr) !important; }
  .admin-main [style*="justify-content: space-between"] { flex-wrap: wrap; gap: 10px; }
  .admin-main input, .admin-main select, .admin-main svg, .admin-main canvas { max-width:100%; }
  .admin-main [style*="grid-column: span"] { grid-column: 1 / -1 !important; }
  .admin-header { padding: 0 12px !important; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
    scroll-behavior: auto !important;
  }
}
`

export default AdminRoot

