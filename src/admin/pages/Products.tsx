import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Plus, Search, Eye, Pencil, Copy, Power, Trash2, RefreshCw, Package } from 'lucide-react'
import { api } from '../../lib/api'
import { ConfirmDialog, EmptyState, Pagination, Spinner } from '../components/Primitives'
import ProductForm, { draftFromProduct, emptyDraft, type AdminCategory, type ProductDraft } from '../components/ProductForm'

type Product = {
  _id: string
  name: string
  slug: string
  sku?: string
  category?: { _id?: string; name: string; slug: string } | string
  price: number
  originalPrice?: number
  costPrice?: number
  stock: number
  images?: string[]
  productType?: string
  isActive?: boolean
  isFeatured?: boolean
  isBestSeller?: boolean
  lowStockThreshold?: number
  createdAt?: string
}

const PAGE_SIZE = 10

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<AdminCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)

  // filters
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [productType, setProductType] = useState('')
  const [stockStatus, setStockStatus] = useState('')
  const [activeFilter, setActiveFilter] = useState('')
  const [sort, setSort] = useState('newest')

  // selection & dialogs
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null)
  const [editing, setEditing] = useState<ProductDraft | null>(null)
  const [viewing, setViewing] = useState<Product | null>(null)
  const [stockEditing, setStockEditing] = useState<Product | null>(null)
  const [stockValue, setStockValue] = useState(0)
  const [busyId, setBusyId] = useState('')

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    api.admin.products({
      search: search || undefined,
      category: category || undefined,
      productType: productType || undefined,
      stockStatus: stockStatus || undefined,
      active: activeFilter === '' ? undefined : activeFilter === 'active',
      sort,
      page,
      limit: PAGE_SIZE,
    })
      .then((r) => {
        setProducts(r.data || [])
        setTotal((r as any).pagination?.total ?? (r.data || []).length)
        setSelected(new Set())
      })
      .catch((err) => { setError(err instanceof Error ? err.message : 'Unable to load products'); setProducts([]) })
      .finally(() => setLoading(false))
  }, [search, category, productType, stockStatus, activeFilter, sort, page])

  useEffect(() => {
    api.admin.categories().then((r) => setCategories(r.data || [])).catch(() => setCategories([]))
  }, [])

  useEffect(() => {
    const timer = setTimeout(load, 250)
    return () => clearTimeout(timer)
  }, [load])

  // Reset to page 1 when a filter changes
  useEffect(() => { setPage(1) }, [search, category, productType, stockStatus, activeFilter, sort])

  const categoryLabel = (c: Product['category']) => typeof c === 'string' ? c : c?.name || '—'
  const stockColor = (p: Product) => p.stock === 0 ? '#8B2F2F' : p.stock <= (p.lowStockThreshold || 5) ? '#C47A28' : '#5a7a63'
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

  const toggleActive = (p: Product) => withBusy(p._id, () => api.admin.updateProduct(p._id, { isActive: !p.isActive }), p.isActive ? 'Product deactivated' : 'Product activated')
  const duplicate = (p: Product) => withBusy(p._id, () => api.admin.duplicateProduct(p._id), 'Product duplicated')

  const doDelete = async () => {
    if (!confirmDelete) return
    await withBusy(confirmDelete._id, () => api.admin.deleteProduct(confirmDelete._id), 'Product removed')
    setConfirmDelete(null)
  }

  const saveStock = async () => {
    if (!stockEditing) return
    if (!Number.isInteger(stockValue) || stockValue < 0) { toast.error('Stock must be a whole number, 0 or more'); return }
    await withBusy(stockEditing._id, () => api.admin.updateStock(stockEditing._id, stockValue), 'Stock updated')
    setStockEditing(null)
  }

  const toggleSelect = (id: string) => setSelected((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id); else next.add(id)
    return next
  })

  const allSelected = products.length > 0 && products.every((p) => selected.has(p._id))
  const toggleSelectAll = () => setSelected(allSelected ? new Set() : new Set(products.map((p) => p._id)))

  const bulkSetActive = async (active: boolean) => {
    const ids = Array.from(selected)
    if (!ids.length) return
    let ok = 0
    for (const id of ids) {
      try { await api.admin.updateProduct(id, { isActive: active }); ok += 1 } catch { /* continue */ }
    }
    toast.success(`${ok} product(s) ${active ? 'activated' : 'deactivated'}`)
    load()
  }

  if (editing) {
    return (
      <ProductForm
        draft={editing}
        categories={categories}
        onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); load() }}
      />
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 26, color: '#244D3B', margin: '0 0 4px' }}>Products</h1>
          <p style={{ color: '#8a9088', fontSize: 13, margin: 0 }}>{total} product{total === 1 ? '' : 's'} in your catalog</p>
        </div>
        <button onClick={() => setEditing(emptyDraft())} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, border: '1px solid #244D3B', background: '#244D3B', color: '#fff', padding: '10px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
          <Plus size={15} /> Add New Product
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 180 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#8a9088' }} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or SKU…" style={{ ...filterStyle, paddingLeft: 30, width: '100%' }} />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} style={filterStyle}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <select value={productType} onChange={(e) => setProductType(e.target.value)} style={filterStyle}>
          <option value="">All types</option>
          <option value="finished-product">Finished</option>
          <option value="raw-ingredient">Raw ingredient</option>
          <option value="DIY-supply">DIY supply</option>
        </select>
        <select value={stockStatus} onChange={(e) => setStockStatus(e.target.value)} style={filterStyle}>
          <option value="">All stock</option>
          <option value="in-stock">In stock</option>
          <option value="low-stock">Low stock</option>
          <option value="out-of-stock">Out of stock</option>
        </select>
        <select value={activeFilter} onChange={(e) => setActiveFilter(e.target.value)} style={filterStyle}>
          <option value="">Active & inactive</option>
          <option value="active">Active only</option>
          <option value="inactive">Inactive only</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} style={filterStyle}>
          <option value="newest">Newest</option>
          <option value="name">Name A–Z</option>
          <option value="price-low">Price: low → high</option>
          <option value="price-high">Price: high → low</option>
          <option value="stock-low">Stock: low → high</option>
          <option value="stock-high">Stock: high → low</option>
        </select>
        <button onClick={load} title="Refresh" style={{ ...filterStyle, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {selected.size > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#E7EDE4', border: '1px solid #A5B59A', borderRadius: 10, padding: '8px 14px', marginBottom: 12, fontSize: 12, color: '#244D3B' }}>
          <strong>{selected.size} selected</strong>
          <button onClick={() => bulkSetActive(true)} style={bulkBtn}>Activate</button>
          <button onClick={() => bulkSetActive(false)} style={bulkBtn}>Deactivate</button>
          <button onClick={() => setSelected(new Set())} style={{ ...bulkBtn, marginLeft: 'auto' }}>Clear</button>
        </div>
      )}

      {loading ? <Spinner /> : error ? (
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 40, textAlign: 'center', color: '#8B2F2F', fontSize: 13 }}>
          {error}
          <div style={{ marginTop: 12 }}><button onClick={load} style={{ ...bulkBtn, border: '1px solid #244D3B', color: '#244D3B', background: '#fff', borderRadius: 8, padding: '8px 16px' }}>Try again</button></div>
        </div>
      ) : products.length === 0 ? (
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14 }}>
          <EmptyState icon={<Package size={22} />} title="No products found" sub="Adjust your filters or add a new product." />
        </div>
      ) : (
        <div style={{ background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #E9E1D3', color: '#8a9088', textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: 10 }}>
                  <th style={{ padding: '10px 8px', width: 32 }}><input type="checkbox" checked={allSelected} onChange={toggleSelectAll} style={{ accentColor: '#244D3B' }} /></th>
                  <th style={{ textAlign: 'left', padding: '10px 8px' }}>Product</th>
                  <th style={{ textAlign: 'left', padding: '10px 8px' }}>SKU</th>
                  <th style={{ textAlign: 'left', padding: '10px 8px' }}>Category</th>
                  <th style={{ textAlign: 'right', padding: '10px 8px' }}>Price</th>
                  <th style={{ textAlign: 'right', padding: '10px 8px' }}>Stock</th>
                  <th style={{ textAlign: 'center', padding: '10px 8px' }}>Status</th>
                  <th style={{ textAlign: 'right', padding: '10px 8px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id} style={{ borderBottom: '1px solid #f0ede4', opacity: busyId === p._id ? 0.55 : 1 }}>
                    <td style={{ padding: '10px 8px' }}><input type="checkbox" checked={selected.has(p._id)} onChange={() => toggleSelect(p._id)} style={{ accentColor: '#244D3B' }} /></td>
                    <td style={{ padding: '10px 8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {p.images?.[0] ? <img src={p.images[0]} alt="" style={{ width: 34, height: 34, borderRadius: 6, objectFit: 'cover', background: '#FAF9F5' }} /> : <div style={{ width: 34, height: 34, borderRadius: 6, background: '#FAF9F5', display: 'grid', placeItems: 'center', color: '#8a9088' }}><Package size={14} /></div>}
                        <div>
                          <div style={{ fontWeight: 600, color: '#292D28' }}>{p.name}</div>
                          <div style={{ fontSize: 10, color: '#8a9088', textTransform: 'capitalize' }}>{(p.productType || '').replace('-', ' ')}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '10px 8px', color: '#5a6158' }}>{p.sku || '—'}</td>
                    <td style={{ padding: '10px 8px', color: '#5a6158' }}>{categoryLabel(p.category)}</td>
                    <td style={{ padding: '10px 8px', textAlign: 'right', color: '#292D28' }}>₹{p.price.toLocaleString('en-IN')}</td>
                    <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 600, color: stockColor(p) }}>{p.stock}</td>
                    <td style={{ padding: '10px 8px', textAlign: 'center' }}>
                      <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 4, background: p.isActive ? '#E7EDE4' : '#F0EDE4', color: p.isActive ? '#244D3B' : '#8a9088', fontWeight: 600 }}>
                        {p.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                        <ActionIcon title="View" onClick={() => setViewing(p)}><Eye size={13} /></ActionIcon>
                        <ActionIcon title="Edit" onClick={() => setEditing(draftFromProduct(p))}><Pencil size={13} /></ActionIcon>
                        <ActionIcon title="Duplicate" onClick={() => duplicate(p)}><Copy size={13} /></ActionIcon>
                        <ActionIcon title="Update stock" onClick={() => { setStockEditing(p); setStockValue(p.stock) }}><Package size={13} /></ActionIcon>
                        <ActionIcon title={p.isActive ? 'Deactivate' : 'Activate'} onClick={() => toggleActive(p)}><Power size={13} /></ActionIcon>
                        <ActionIcon title="Delete" onClick={() => setConfirmDelete(p)} danger><Trash2 size={13} /></ActionIcon>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ padding: '12px 16px', borderTop: '1px solid #E9E1D3' }}>
            <Pagination page={page} limit={PAGE_SIZE} total={total} onPage={setPage} />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        message={`Delete "${confirmDelete?.name}"? If this product appears in past orders it will be deactivated instead of permanently removed.`}
        confirmLabel="Delete product"
        onConfirm={() => void doDelete()}
        onCancel={() => setConfirmDelete(null)}
      />

      {viewing && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(41,45,40,0.45)', zIndex: 200, display: 'grid', placeItems: 'center', padding: 20 }} onClick={(e) => { if (e.target === e.currentTarget) setViewing(null) }}>
          <div style={{ background: '#fff', borderRadius: 16, maxWidth: 560, width: '100%', maxHeight: '88vh', overflowY: 'auto', border: '1px solid #E9E1D3' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid #E9E1D3' }}>
              <h3 style={{ margin: 0, fontFamily: 'Playfair Display, serif', fontSize: 16, color: '#244D3B' }}>{viewing.name}</h3>
              <button onClick={() => setViewing(null)} style={{ border: 0, background: 'transparent', fontSize: 20, color: '#8a9088', cursor: 'pointer' }}>×</button>
            </div>
            <div style={{ padding: 20, fontSize: 13, color: '#5a6158' }}>
              {viewing.images?.[0] && <img src={viewing.images[0]} alt="" style={{ width: '100%', maxHeight: 220, objectFit: 'cover', borderRadius: 10, marginBottom: 14 }} />}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <Detail label="SKU" value={viewing.sku || '—'} />
                <Detail label="Category" value={categoryLabel(viewing.category)} />
                <Detail label="Price" value={`₹${viewing.price.toLocaleString('en-IN')}`} />
                <Detail label="Original price" value={viewing.originalPrice ? `₹${viewing.originalPrice.toLocaleString('en-IN')}` : '—'} />
                <Detail label="Cost price" value={`₹${(viewing.costPrice || 0).toLocaleString('en-IN')}`} />
                <Detail label="Stock" value={String(viewing.stock)} />
                <Detail label="Low-stock threshold" value={String(viewing.lowStockThreshold || 5)} />
                <Detail label="Status" value={viewing.isActive ? 'Active' : 'Inactive'} />
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
                <button onClick={() => { setViewing(null); setEditing(draftFromProduct(viewing)) }} style={{ flex: 1, border: '1px solid #244D3B', background: '#244D3B', color: '#fff', padding: '9px 0', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Edit product</button>
                <button onClick={() => setViewing(null)} style={{ flex: 1, border: '1px solid #E9E1D3', background: '#fff', color: '#5a6158', padding: '9px 0', borderRadius: 8, fontSize: 12, cursor: 'pointer' }}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {stockEditing && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(41,45,40,0.45)', zIndex: 200, display: 'grid', placeItems: 'center', padding: 20 }} onClick={(e) => { if (e.target === e.currentTarget) setStockEditing(null) }}>
          <div style={{ background: '#fff', borderRadius: 16, maxWidth: 380, width: '100%', border: '1px solid #E9E1D3', padding: 22 }}>
            <h3 style={{ margin: '0 0 6px', fontFamily: 'Playfair Display, serif', fontSize: 16, color: '#244D3B' }}>Update stock</h3>
            <p style={{ margin: '0 0 14px', fontSize: 12, color: '#8a9088' }}>{stockEditing.name} · current: {stockEditing.stock}</p>
            <input type="number" min={0} value={stockValue} onChange={(e) => setStockValue(Number(e.target.value))} style={{ ...filterStyle, width: '100%' }} autoFocus />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
              <button onClick={() => setStockEditing(null)} style={{ border: '1px solid #E9E1D3', background: '#fff', color: '#5a6158', padding: '9px 16px', borderRadius: 8, fontSize: 12, cursor: 'pointer' }}>Cancel</button>
              <button onClick={() => void saveStock()} style={{ border: '1px solid #244D3B', background: '#244D3B', color: '#fff', padding: '9px 16px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Save stock</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ActionIcon({ title, onClick, danger, children }: { title: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button title={title} aria-label={title} onClick={onClick} style={{ border: '1px solid #E9E1D3', background: '#fff', borderRadius: 6, width: 26, height: 26, display: 'grid', placeItems: 'center', cursor: 'pointer', color: danger ? '#8B2F2F' : '#5a6158' }}>
      {children}
    </button>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a9088' }}>{label}</div>
      <div style={{ fontSize: 13, color: '#292D28', fontWeight: 500 }}>{value}</div>
    </div>
  )
}

const filterStyle: React.CSSProperties = { border: '1px solid #E9E1D3', borderRadius: 8, padding: '8px 10px', fontSize: 12, background: '#fff', color: '#5a6158' }
const bulkBtn: React.CSSProperties = { border: 0, background: 'transparent', color: '#244D3B', fontSize: 12, fontWeight: 600, cursor: 'pointer', padding: '2px 6px' }

