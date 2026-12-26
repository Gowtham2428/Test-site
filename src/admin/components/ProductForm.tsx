import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { toast } from 'sonner'
import { Upload, ImageOff, ArrowLeft, ArrowRight, Trash2 } from 'lucide-react'
import { api, backendConfigured } from '../../lib/api'

export type AdminCategory = { _id: string; name: string }
export type ProductVariantDraft = { name: string; price: number; stock: number; unit: 'mg' | 'g' | 'gm' | 'kg' | 'ml' | 'l' | 'piece' }
export type ProductDraft = {
  _id?: string
  name: string
  slug: string
  sku: string
  shortDescription: string
  description: string
  category: string
  productType: 'finished-product' | 'raw-ingredient' | 'DIY-supply'
  price: number
  originalPrice: number
  costPrice: number
  stock: number
  lowStockThreshold: number
  images: string[]
  isActive: boolean
  isFeatured: boolean
  isBestSeller: boolean
  isNew: boolean
  variants: ProductVariantDraft[]
}

const PRODUCT_TYPES: Array<{ value: ProductDraft['productType']; label: string }> = [
  { value: 'finished-product', label: 'Finished Product' },
  { value: 'raw-ingredient', label: 'Raw Ingredient' },
  { value: 'DIY-supply', label: 'DIY Supply' },
]

const MAX_IMAGE_MB = 5
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']

export function emptyDraft(): ProductDraft {
  return {
    name: '', slug: '', sku: '', shortDescription: '', description: '',
    category: '', productType: 'finished-product',
    price: 0, originalPrice: 0, costPrice: 0, stock: 0, lowStockThreshold: 5,
    images: [], isActive: true, isFeatured: false, isBestSeller: false, isNew: false,
    variants: [],
  }
}

export function draftFromProduct(product: any): ProductDraft {
  const categoryId = product.category && typeof product.category === 'object' ? product.category._id : product.category
  return {
    _id: product._id,
    name: product.name ?? '',
    slug: product.slug ?? '',
    sku: product.sku ?? '',
    shortDescription: product.shortDescription ?? '',
    description: product.description ?? '',
    category: categoryId ?? '',
    productType: product.productType ?? 'finished-product',
    price: product.price ?? 0,
    originalPrice: product.originalPrice ?? 0,
    costPrice: product.costPrice ?? 0,
    stock: product.stock ?? 0,
    lowStockThreshold: product.lowStockThreshold ?? 5,
    images: Array.isArray(product.images) ? product.images : [],
    isActive: product.isActive ?? true,
    isFeatured: product.isFeatured ?? false,
    isBestSeller: product.isBestSeller ?? false,
    isNew: product.isNew ?? false,
    variants: Array.isArray(product.variants) ? product.variants.map((variant: any) => ({ name: variant.name ?? '', price: variant.price ?? product.price ?? 0, stock: variant.stock ?? product.stock ?? 0, unit: variant.unit ?? 'g' })) : [],
  }
}

function slugify(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

export function validateDraft(draft: ProductDraft): Record<string, string> {
  const errors: Record<string, string> = {}
  if (draft.name.trim().length < 2) errors.name = 'Product name must be at least 2 characters.'
  if (draft.sku.trim().length < 2) errors.sku = 'SKU is required (at least 2 characters).'
  if (!draft.category) errors.category = 'Please choose a category.'
  if (draft.description.trim().length < 10) errors.description = 'Description must be at least 10 characters.'
  if (draft.price < 0) errors.price = 'Price cannot be negative.'
  if (draft.originalPrice < 0) errors.originalPrice = 'Original price cannot be negative.'
  if (draft.costPrice < 0) errors.costPrice = 'Cost price cannot be negative.'
  if (!Number.isInteger(draft.stock) || draft.stock < 0) errors.stock = 'Stock must be a whole number, 0 or more.'
  if (!Number.isInteger(draft.lowStockThreshold) || draft.lowStockThreshold < 0) errors.lowStockThreshold = 'Threshold must be a whole number, 0 or more.'
  if (draft.originalPrice > 0 && draft.price > draft.originalPrice) errors.price = 'Selling price cannot be higher than the original price.'
  if (draft.images.length === 0) errors.images = 'Add at least one product image.'
  const names = draft.variants.map((variant) => variant.name.trim().toLowerCase()).filter(Boolean)
  if (new Set(names).size !== names.length) errors.variants = 'Variant names must be unique.'
  if (draft.variants.some((variant) => !variant.name.trim() || variant.price < 0 || variant.stock < 0)) errors.variants = 'Each variant needs a name, valid price and stock.'
  return errors
}

function ImageManager({ images, onChange }: { images: string[]; onChange: (next: string[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [broken, setBroken] = useState<Record<string, boolean>>({})

  const upload = async (files: FileList | File[]) => {
    const list = Array.from(files)
    const valid: File[] = []
    for (const file of list) {
      if (!ACCEPTED.includes(file.type)) { toast.error(`${file.name}: only JPG, PNG or WEBP allowed`); continue }
      if (file.size > MAX_IMAGE_MB * 1024 * 1024) { toast.error(`${file.name}: exceeds ${MAX_IMAGE_MB}MB`); continue }
      valid.push(file)
    }
    if (!valid.length) return
    if (!backendConfigured) { toast.error('Backend not configured; cannot upload images'); return }

    setUploading(true)
    setProgress(15)
    try {
      const ticker = setInterval(() => setProgress((p) => Math.min(90, p + 12)), 350)
      const res = await api.admin.uploadImages(valid)
      clearInterval(ticker)
      setProgress(100)
      const uploaded = (res.data || []).map((item: any) => item?.url).filter((url: any): url is string => typeof url === 'string')
      if (!uploaded.length) throw new Error('Upload finished but no image URLs were returned')
      onChange([...images, ...uploaded])
      toast.success(`${uploaded.length} image(s) uploaded`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Image upload failed')
    } finally {
      setUploading(false)
      setTimeout(() => setProgress(0), 600)
    }
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    if (event.dataTransfer.files?.length) void upload(event.dataTransfer.files)
  }

  const remove = (url: string) => onChange(images.filter((image) => image !== url))
  const makePrimary = (url: string) => onChange([url, ...images.filter((image) => image !== url)])
  const move = (from: number, to: number) => {
    if (to < 0 || to >= images.length) return
    const next = [...images]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    onChange(next)
  }

  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click() }}
        style={{
          border: `2px dashed ${dragging ? '#244D3B' : '#E9E1D3'}`,
          borderRadius: 12,
          padding: '28px 16px',
          textAlign: 'center',
          cursor: 'pointer',
          background: dragging ? '#E7EDE4' : '#FAF9F5',
          color: '#5a6158',
          transition: 'all 0.15s',
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED.join(',')}
          multiple
          hidden
          onChange={(e: ChangeEvent<HTMLInputElement>) => { if (e.target.files) void upload(e.target.files); e.target.value = '' }}
        />
        {uploading ? (
          <>
            <div style={{ fontSize: 13, marginBottom: 10 }}>Uploading images… {progress}%</div>
            <div style={{ height: 6, background: '#E9E1D3', borderRadius: 3, overflow: 'hidden', maxWidth: 280, margin: '0 auto' }}>
              <div style={{ height: '100%', width: `${progress}%`, background: '#244D3B', transition: 'width 0.3s' }} />
            </div>
          </>
        ) : (
          <>
            <Upload size={22} style={{ marginBottom: 8 }} />
            <div style={{ fontSize: 13, fontWeight: 600 }}>Drag & drop images here, or click to browse</div>
            <div style={{ fontSize: 11, marginTop: 4 }}>JPG, PNG or WEBP · up to {MAX_IMAGE_MB}MB each · max 8 at a time</div>
          </>
        )}
      </div>


      {images.length > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 10, marginTop: 14 }}>
          {images.map((url, index) => (
            <div key={url} style={{ position: 'relative', border: index === 0 ? '2px solid #244D3B' : '1px solid #E9E1D3', borderRadius: 10, overflow: 'hidden', background: '#fff' }}>
              <div style={{ aspectRatio: '1', display: 'grid', placeItems: 'center', background: '#FAF9F5' }}>
                {broken[url] ? (
                  <div style={{ textAlign: 'center', color: '#8a9088', fontSize: 10, padding: 6 }}>
                    <ImageOff size={18} style={{ margin: '0 auto 4px' }} />Image unavailable
                  </div>
                ) : (
                  <img src={url} alt="" onError={() => setBroken((b) => ({ ...b, [url]: true }))} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                )}
              </div>
              {index === 0 && (
                <span style={{ position: 'absolute', top: 4, left: 4, background: '#244D3B', color: '#fff', fontSize: 8, padding: '2px 5px', borderRadius: 4, letterSpacing: '0.05em' }}>PRIMARY</span>
              )}
              <div style={{ display: 'flex', borderTop: '1px solid #E9E1D3' }}>
                <button type="button" title="Move left" onClick={() => move(index, index - 1)} disabled={index === 0} style={iconBtn}><ArrowLeft size={12} /></button>
                <button type="button" title={index === 0 ? 'Already primary' : 'Make primary'} onClick={() => makePrimary(url)} disabled={index === 0} style={iconBtn}>★</button>
                <button type="button" title="Move right" onClick={() => move(index, index + 1)} disabled={index === images.length - 1} style={iconBtn}><ArrowRight size={12} /></button>
                <button type="button" title="Remove" onClick={() => remove(url)} style={{ ...iconBtn, color: '#8B2F2F' }}><Trash2 size={12} /></button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ marginTop: 10, fontSize: 12, color: '#8a9088', display: 'flex', alignItems: 'center', gap: 6 }}>
          <ImageOff size={14} /> No images added yet.
        </div>
      )}
    </div>
  )
}

const iconBtn: React.CSSProperties = {
  flex: 1,
  border: 0,
  borderRight: '1px solid #E9E1D3',
  background: '#fff',
  padding: '5px 0',
  cursor: 'pointer',
  color: '#5a6158',
  display: 'grid',
  placeItems: 'center',
}


const fieldStyle: React.CSSProperties = { width: '100%', padding: '10px 12px', border: '1px solid #E9E1D3', borderRadius: 8, fontSize: 13, background: '#fff', color: '#292D28' }
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8a9088', fontWeight: 600, marginBottom: 6 }
const errorStyle: React.CSSProperties = { color: '#8B2F2F', fontSize: 11, marginTop: 4 }
const sectionStyle: React.CSSProperties = { background: '#fff', border: '1px solid #E9E1D3', borderRadius: 14, padding: 22, marginBottom: 18 }

export default function ProductForm({
  draft,
  categories,
  onClose,
  onSaved,
}: {
  draft: ProductDraft
  categories: AdminCategory[]
  onClose: () => void
  onSaved: () => void
}) {
  const [values, setValues] = useState<ProductDraft>(draft)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [slugTouched, setSlugTouched] = useState(Boolean(draft.slug))
  const [dirty, setDirty] = useState(false)

  const set = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }))
    setDirty(true)
    if (errors[key as string]) setErrors((prev) => { const next = { ...prev }; delete next[key as string]; return next })
  }

  const onChangeName = (name: string) => {
    setValues((prev) => ({ ...prev, name, slug: slugTouched ? prev.slug : slugify(name) }))
    setDirty(true)
    if (errors.name) setErrors((prev) => { const next = { ...prev }; delete next.name; return next })
  }

  const requestClose = () => {
    if (dirty && !window.confirm('You have unsaved changes. Discard them?')) return
    onClose()
  }

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (dirty) { event.preventDefault(); event.returnValue = '' }
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])

  const save = async (activate?: boolean) => {
    const payload = { ...values, ...(activate !== undefined ? { isActive: activate } : {}) }
    const validation = validateDraft(payload)
    if (Object.keys(validation).length) {
      setErrors(validation)
      toast.error('Please fix the highlighted fields')
      return
    }
    setSaving(true)
    try {
      const body = {
        name: payload.name.trim(),
        slug: payload.slug.trim() || slugify(payload.name),
        sku: payload.sku.trim(),
        shortDescription: payload.shortDescription.trim() || undefined,
        description: payload.description.trim(),
        category: payload.category,
        productType: payload.productType,
        price: payload.price,
        originalPrice: payload.originalPrice || undefined,
        costPrice: payload.costPrice,
        stock: payload.stock,
        lowStockThreshold: payload.lowStockThreshold,
        variants: payload.variants.map((variant) => ({ ...variant, name: variant.name.trim() })),
        images: payload.images,
        isActive: payload.isActive,
        isFeatured: payload.isFeatured,
        isBestSeller: payload.isBestSeller,
        isNew: payload.isNew,
      }
      if (values._id) await api.admin.updateProduct(values._id, body)
      else await api.admin.createProduct(body)
      toast.success(values._id ? 'Product updated' : activate === false ? 'Product saved as draft' : 'Product created')
      window.dispatchEvent(new Event('mipri-products-sync'))
      setDirty(false)
      onSaved()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to save product'
      if (/sku/i.test(message)) setErrors({ sku: message })
      if (/slug/i.test(message)) setErrors({ slug: message })
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  const discountPercent = values.originalPrice > 0 && values.price >= 0
    ? Math.max(0, Math.round((1 - values.price / values.originalPrice) * 100))
    : 0

  return (
    <div style={{ background: '#FAF9F5' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={requestClose} style={{ border: '1px solid #E9E1D3', background: '#fff', borderRadius: 8, padding: 8, cursor: 'pointer', color: '#5a6158' }} aria-label="Back"><ArrowLeft size={16} /></button>
          <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 22, color: '#244D3B', margin: 0 }}>{values._id ? 'Edit Product' : 'New Product'}</h2>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={requestClose} style={{ border: '1px solid #E9E1D3', background: '#fff', color: '#5a6158', padding: '10px 18px', borderRadius: 8, fontSize: 13, cursor: 'pointer' }}>Cancel</button>
          {!values._id && (
            <button onClick={() => void save(false)} disabled={saving} style={{ border: '1px solid #244D3B', background: '#fff', color: '#244D3B', padding: '10px 18px', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: saving ? 'wait' : 'pointer' }}>Save as Draft</button>
          )}
          <button onClick={() => void save(true)} disabled={saving} style={{ border: '1px solid #244D3B', background: '#244D3B', color: '#fff', padding: '10px 18px', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: saving ? 'wait' : 'pointer' }}>
            {saving ? 'Saving…' : values._id ? 'Save Changes' : 'Publish Product'}
          </button>
        </div>
      </div>


      <div style={sectionStyle}>
        <h3 style={{ fontFamily: 'Playfair Display, serif', fontSize: 15, color: '#244D3B', margin: '0 0 16px' }}>Basic Information</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
          <div>
            <label style={labelStyle}>Product name *</label>
            <input value={values.name} onChange={(e) => onChangeName(e.target.value)} placeholder="e.g. Rose & Hibiscus Face Polish" style={fieldStyle} />
            {errors.name && <div style={errorStyle}>{errors.name}</div>}
          </div>
          <div>
            <label style={labelStyle}>SKU *</label>
            <input value={values.sku} onChange={(e) => set('sku', e.target.value.toUpperCase())} placeholder="e.g. MN-ROSE-POLISH" style={fieldStyle} />
            {errors.sku && <div style={errorStyle}>{errors.sku}</div>}
          </div>
          <div>
            <label style={labelStyle}>Slug (URL) *</label>
            <input value={values.slug} onChange={(e) => { setSlugTouched(true); set('slug', slugify(e.target.value)) }} placeholder="rose-hibiscus-face-polish" style={fieldStyle} />
            {errors.slug && <div style={errorStyle}>{errors.slug}</div>}
          </div>
          <div>
            <label style={labelStyle}>Category *</label>
            <select value={values.category} onChange={(e) => set('category', e.target.value)} style={fieldStyle}>
              <option value="">Select a category…</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            {errors.category && <div style={errorStyle}>{errors.category}</div>}
          </div>
          <div>
            <label style={labelStyle}>Product type *</label>
            <select value={values.productType} onChange={(e) => set('productType', e.target.value as ProductDraft['productType'])} style={fieldStyle}>
              {PRODUCT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
        </div>
        <div style={{ marginTop: 14 }}>
          <label style={labelStyle}>Short description</label>
          <input value={values.shortDescription} onChange={(e) => set('shortDescription', e.target.value)} placeholder="One-line summary shown in listings" style={fieldStyle} />
        </div>
        <div style={{ marginTop: 14 }}>
          <label style={labelStyle}>Full description *</label>
          <textarea value={values.description} onChange={(e) => set('description', e.target.value)} rows={4} placeholder="Describe the product, its story and what makes it special…" style={{ ...fieldStyle, resize: 'vertical' }} />
          {errors.description && <div style={errorStyle}>{errors.description}</div>}
        </div>
      </div>


      <div style={sectionStyle}>
        <h3 style={{ fontFamily: 'Playfair Display, serif', fontSize: 15, color: '#244D3B', margin: '0 0 16px' }}>Product Images</h3>
        <ImageManager images={values.images} onChange={(next) => set('images', next)} />
        {errors.images && <div style={errorStyle}>{errors.images}</div>}
      </div>

      <div style={sectionStyle}>
        <h3 style={{ fontFamily: 'Playfair Display, serif', fontSize: 15, color: '#244D3B', margin: '0 0 16px' }}>Pricing</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
          <div>
            <label style={labelStyle}>Selling price (₹) *</label>
            <input type="number" min={0} value={values.price} onChange={(e) => set('price', Number(e.target.value))} style={fieldStyle} />
            {errors.price && <div style={errorStyle}>{errors.price}</div>}
          </div>
          <div>
            <label style={labelStyle}>Original / MRP (₹)</label>
            <input type="number" min={0} value={values.originalPrice} onChange={(e) => set('originalPrice', Number(e.target.value))} style={fieldStyle} />
            {errors.originalPrice && <div style={errorStyle}>{errors.originalPrice}</div>}
          </div>
          <div>
            <label style={labelStyle}>Cost price (₹)</label>
            <input type="number" min={0} value={values.costPrice} onChange={(e) => set('costPrice', Number(e.target.value))} style={fieldStyle} />
            {errors.costPrice && <div style={errorStyle}>{errors.costPrice}</div>}
          </div>
          <div>
            <label style={labelStyle}>Discount</label>
            <div style={{ ...fieldStyle, background: '#FAF9F5', color: '#244D3B', fontWeight: 600 }}>{discountPercent}% off</div>
          </div>
        </div>
      </div>

      <div style={sectionStyle}>
        <h3 style={{ fontFamily: 'Playfair Display, serif', fontSize: 15, color: '#244D3B', margin: '0 0 16px' }}>Inventory</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
          <div>
            <label style={labelStyle}>Stock quantity *</label>
            <input type="number" min={0} value={values.stock} onChange={(e) => set('stock', Number(e.target.value))} style={fieldStyle} />
            {errors.stock && <div style={errorStyle}>{errors.stock}</div>}
          </div>
          <div>
            <label style={labelStyle}>Low-stock threshold</label>
            <input type="number" min={0} value={values.lowStockThreshold} onChange={(e) => set('lowStockThreshold', Number(e.target.value))} style={fieldStyle} />
            {errors.lowStockThreshold && <div style={errorStyle}>{errors.lowStockThreshold}</div>}
          </div>
        </div>
      </div>

      <div style={sectionStyle}>
        <h3 style={{ fontFamily: 'Playfair Display, serif', fontSize: 15, color: '#244D3B', margin: '0 0 6px' }}>Purchase options</h3>
        <p style={{ color: '#5a6158', fontSize: 12, margin: '0 0 14px' }}>Add sizes such as 100 ml, 250 g or 1 kg. Each option can have its own price and stock.</p>
        {values.variants.map((variant, index) => <div key={index} style={{ display: 'grid', gridTemplateColumns: '1.2fr .8fr .8fr .8fr auto', gap: 8, alignItems: 'end', marginBottom: 8 }}>
          <div><label style={labelStyle}>Label</label><input value={variant.name} placeholder="100 ml" onChange={(e) => { const next = [...values.variants]; next[index] = { ...variant, name: e.target.value }; set('variants', next) }} style={fieldStyle} /></div>
          <div><label style={labelStyle}>Unit</label><select value={variant.unit} onChange={(e) => { const next = [...values.variants]; next[index] = { ...variant, unit: e.target.value as ProductVariantDraft['unit'] }; set('variants', next) }} style={fieldStyle}><option value="mg">mg</option><option value="g">g</option><option value="gm">gm</option><option value="kg">kg</option><option value="ml">ml</option><option value="l">l</option><option value="piece">piece</option></select></div>
          <div><label style={labelStyle}>Price (₹)</label><input type="number" min={0} value={variant.price} onChange={(e) => { const next = [...values.variants]; next[index] = { ...variant, price: Number(e.target.value) }; set('variants', next) }} style={fieldStyle} /></div>
          <div><label style={labelStyle}>Stock</label><input type="number" min={0} value={variant.stock} onChange={(e) => { const next = [...values.variants]; next[index] = { ...variant, stock: Number(e.target.value) }; set('variants', next) }} style={fieldStyle} /></div>
          <button type="button" onClick={() => set('variants', values.variants.filter((_, itemIndex) => itemIndex !== index))} style={{ ...fieldStyle, width: 40, color: '#8B2F2F', cursor: 'pointer' }}>×</button>
        </div>)}
        <button type="button" onClick={() => set('variants', [...values.variants, { name: '', price: values.price, stock: values.stock, unit: 'g' }])} style={{ border: '1px solid #244D3B', background: '#fff', color: '#244D3B', borderRadius: 8, padding: '9px 14px', cursor: 'pointer', fontSize: 12 }}>+ Add quantity option</button>
        {errors.variants && <div style={errorStyle}>{errors.variants}</div>}
      </div>

      <div style={sectionStyle}>
        <h3 style={{ fontFamily: 'Playfair Display, serif', fontSize: 15, color: '#244D3B', margin: '0 0 16px' }}>Visibility & Status</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20 }}>
          <Toggle label="Active (visible in store)" checked={values.isActive} onChange={(v) => set('isActive', v)} />
          <Toggle label="Featured" checked={values.isFeatured} onChange={(v) => set('isFeatured', v)} />
          <Toggle label="Bestseller" checked={values.isBestSeller} onChange={(v) => set('isBestSeller', v)} />
          <Toggle label="New arrival" checked={values.isNew} onChange={(v) => set('isNew', v)} />
        </div>
      </div>
    </div>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13, color: '#5a6158', cursor: 'pointer', userSelect: 'none' }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ width: 16, height: 16, accentColor: '#244D3B' }} />
      {label}
    </label>
  )
}

