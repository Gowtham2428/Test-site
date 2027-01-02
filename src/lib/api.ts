export const backendConfigured = Boolean(import.meta.env.VITE_API_URL)
const configuredApiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:4000/api').trim().replace(/\/+$/, '')
export const API_BASE_URL = /\/api$/i.test(configuredApiUrl) ? configuredApiUrl : `${configuredApiUrl}/api`

type ApiResponse<T> = { success: boolean; message?: string; data: T; pagination?: { page: number; limit: number; total: number; totalPages: number } }

async function request<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const headers = options.body instanceof FormData ? { ...options.headers } : { 'Content-Type': 'application/json', ...options.headers }
  const send = () => fetch(`${API_BASE_URL}${path}`, { ...options, credentials: 'include', headers })
  let response = await send()
  if (response.status === 401 && ['/auth/me', '/auth/profile', '/auth/change-password'].includes(path)) {
    const refresh = await fetch(`${API_BASE_URL}/auth/refresh`, { method: 'POST', credentials: 'include' })
    if (refresh.ok) response = await send()
  }
  if (options.method?.toUpperCase() === 'DELETE' && response.status === 204) {
    return { success: true, data: null as unknown as T }
  }
  const body = await response.json().catch(() => ({})) as ApiResponse<T>
  if (!response.ok || !body.success) throw new Error(body.message || 'Request failed')
  return body
}

async function requestCsv(path: string, filename: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}${path}`, { credentials: 'include' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.message || 'Failed to download report')
  }
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export type ApiProduct = {
  _id: string
  name: string
  slug: string
  description: string
  shortDescription?: string
  images: string[]
  price: number
  originalPrice?: number
  costPrice?: number
  stock: number
  lowStockThreshold?: number
  productType: 'finished-product' | 'raw-ingredient' | 'DIY-supply'
  category?: { name: string; slug: string } | string
  availableSizes?: string[]
  variants?: Array<{ name: string; price?: number; stock?: number; sku?: string; unit?: string }>
  ingredients?: string[]
  benefits?: string[]
  usageInstructions?: string
  averageRating: number
  reviewCount: number
  isFeatured: boolean
  isBestSeller: boolean
  isNew: boolean
  isActive: boolean
}

export const api = {
  reviews: {
    create: (productId: string, rating: number, comment: string) =>
      request('/reviews/product/' + encodeURIComponent(productId), {
        method: 'POST', body: JSON.stringify({rating, comment}),
      }),
  },
  products: {
    async list(params: Record<string, string | number | boolean | undefined> = {}) {
      const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
      const result = await request<ApiProduct[]>(`/products?${query.toString()}`)
      return result.data
    },
  },
  auth: {
    register: (payload: { name: string; email: string; password: string; phone?: string }) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
    login: (payload: { email: string; password: string }) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
    logout: () => request('/auth/logout', { method: 'POST' }),
    refresh: () => request('/auth/refresh', { method: 'POST' }),
    me: () => request('/auth/me'),
    updateProfile: (payload: { name: string; phone?: string }) => request('/auth/profile', { method: 'PUT', body: JSON.stringify(payload) }),
    changePassword: (payload: { currentPassword: string; newPassword: string }) => request('/auth/change-password', { method: 'POST', body: JSON.stringify(payload) }),
    forgotPassword: (email: string) => request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
    resetPassword: (token: string, password: string) => request('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) }),
  },
  cart: {
    get: () => request('/cart'),
    add: (payload: { productId: string; quantity: number; variant?: string }) => request('/cart/add', { method: 'POST', body: JSON.stringify(payload) }),
    update: (productId: string, quantity: number, variant?: string) => request(`/cart/update/${productId}`, { method: 'PUT', body: JSON.stringify({ quantity, variant }) }),
    remove: (productId: string, variant?: string) => request(`/cart/remove/${productId}${variant ? `?variant=${encodeURIComponent(variant)}` : ''}`, { method: 'DELETE' }),
    clear: () => request('/cart/clear', { method: 'DELETE' }),
  },
  wishlist: {
    get: () => request('/wishlist'),
    add: (productId: string) => request('/wishlist/add', { method: 'POST', body: JSON.stringify({ productId }) }),
    remove: (productId: string) => request(`/wishlist/remove/${productId}`, { method: 'DELETE' }),
  },
  orders: {
    create: (payload: unknown) => request('/orders', { method: 'POST', body: JSON.stringify(payload) }),
    mine: () => request('/orders/my-orders'),
    get: (orderId: string) => request(`/orders/${orderId}`),
    cancel: (orderId: string, reason: string) => request(`/orders/${orderId}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),
  },
  admin: {
    products: (params?: Record<string, string | number | boolean | undefined>) => {
      const query = new URLSearchParams(Object.entries(params || {}).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
      const qs = query.toString()
      return request<any[]>(`/admin/products${qs ? `?${qs}` : ''}`)
    },
    getProduct: (productId: string) => request<any>(`/admin/products/${productId}`),
    createProduct: (payload: unknown) => request<any>('/admin/products', { method: 'POST', body: JSON.stringify(payload) }),
    updateProduct: (productId: string, payload: unknown) => request<any>(`/admin/products/${productId}`, { method: 'PUT', body: JSON.stringify(payload) }),
    duplicateProduct: (productId: string) => request<any>(`/admin/products/${productId}/duplicate`, { method: 'POST' }),
    deleteProduct: (productId: string) => request<any>(`/admin/products/${productId}`, { method: 'DELETE' }),
    updateStock: (productId: string, stock: number) => request(`/admin/products/${productId}/stock`, { method: 'PATCH', body: JSON.stringify({ stock }) }),
    categories: () => request<any[]>('/admin/categories'),
    createCategory: (payload: unknown) => request<any>('/admin/categories', { method: 'POST', body: JSON.stringify(payload) }),
    updateCategory: (categoryId: string, payload: unknown) => request<any>(`/admin/categories/${categoryId}`, { method: 'PUT', body: JSON.stringify(payload) }),
    deleteCategory: (categoryId: string) => request<any>(`/admin/categories/${categoryId}`, { method: 'DELETE' }),
    customers: (params?: Record<string, string | number | boolean | undefined>) => {
      const query = new URLSearchParams(Object.entries(params || {}).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
      const qs = query.toString()
      return request<any[]>(`/admin/customers${qs ? `?${qs}` : ''}`)
    },
    customer: (userId: string) => request<any>(`/admin/customers/${userId}`),
    updateCustomerStatus: (userId: string, accountStatus: 'active' | 'suspended') => request(`/admin/customers/${userId}/status`, { method: 'PATCH', body: JSON.stringify({ accountStatus }) }),
    coupons: () => request<any[]>('/admin/coupons'),
    createCoupon: (payload: unknown) => request<any>('/admin/coupons', { method: 'POST', body: JSON.stringify(payload) }),
    updateCoupon: (couponId: string, payload: unknown) => request<any>(`/admin/coupons/${couponId}`, { method: 'PUT', body: JSON.stringify(payload) }),
    deleteCoupon: (couponId: string) => request<any>(`/admin/coupons/${couponId}`, { method: 'DELETE' }),
    setCouponStatus: (couponId: string, isActive: boolean) => request<any>(`/admin/coupons/${couponId}/status`, { method: 'PATCH', body: JSON.stringify({ isActive }) }),
    uploadImages: (files: File[]) => { const form = new FormData(); files.forEach(file => form.append('images', file)); return request<any[]>('/admin/uploads/images', { method: 'POST', body: form }) },
    offers: () => request<any[]>('/admin/offers'),
    offer: (offerId: string) => request<any>(`/admin/offers/${offerId}`),
    createOffer: (payload: unknown) => request<any>('/admin/offers', { method: 'POST', body: JSON.stringify(payload) }),
    updateOffer: (offerId: string, payload: unknown) => request<any>(`/admin/offers/${offerId}`, { method: 'PUT', body: JSON.stringify(payload) }),
    deleteOffer: (offerId: string) => request<any>(`/admin/offers/${offerId}`, { method: 'DELETE' }),
    setOfferStatus: (offerId: string, isActive: boolean) => request<any>(`/admin/offers/${offerId}/status`, { method: 'PATCH', body: JSON.stringify({ isActive }) }),
    inventory: (params?: Record<string, string | number | boolean | undefined>) => {
      const query = new URLSearchParams(Object.entries(params || {}).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
      const qs = query.toString()
      return request<any[]>(`/admin/inventory${qs ? `?${qs}` : ''}`)
    },
    adjustStock: (productId: string, payload: { adjustmentType: 'set' | 'add' | 'subtract'; quantity: number; reason: string; notes?: string }) => request<any>(`/admin/inventory/${productId}`, { method: 'PATCH', body: JSON.stringify(payload) }),
    stockMovements: (params?: Record<string, string | number | boolean | undefined>) => {
      const query = new URLSearchParams(Object.entries(params || {}).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
      const qs = query.toString()
      return request<any[]>(`/admin/inventory/movements${qs ? `?${qs}` : ''}`)
    },
    orders: (params?: Record<string, string | number | boolean | undefined>) => {
      const query = new URLSearchParams(Object.entries(params || {}).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
      const qs = query.toString()
      return request<any>(`/admin/orders${qs ? `?${qs}` : ''}`)
    },
    order: (orderId: string) => request<any>(`/admin/orders/${orderId}`),
    updateOrderStatus: (orderId: string, status: string, trackingNumber?: string) => request(`/admin/orders/${orderId}/status`, { method: 'PUT', body: JSON.stringify({ status, trackingNumber }) }),
    refundOrder: (orderId: string, reason?: string) => request<any>(`/admin/orders/${orderId}/refund`, { method: 'POST', body: JSON.stringify({ reason }) }),
    reviews: (params?: Record<string, string | number | boolean | undefined>) => {
      const query = new URLSearchParams(Object.entries(params || {}).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
      const qs = query.toString()
      return request<any>(`/reviews/admin${qs ? `?${qs}` : ''}`)
    },
    pendingReviews: () => request<any[]>('/reviews/admin/pending'),
    moderateReview: (reviewId: string, status: 'approved' | 'rejected') => request(`/reviews/admin/${reviewId}`, { method: 'PATCH', body: JSON.stringify({ isApproved: status === 'approved' }) }),
    deleteReview: (reviewId: string) => request(`/reviews/admin/${reviewId}`, { method: 'DELETE' }),
    dashboard: {
      overview: (params?: Record<string, string | number | boolean | undefined>) => {
        const query = new URLSearchParams(Object.entries(params || {}).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
        const qs = query.toString()
        return request<any>(`/admin/dashboard/overview${qs ? `?${qs}` : ''}`)
      },
      sales: (params?: Record<string, string | number | boolean | undefined>) => {
        const query = new URLSearchParams(Object.entries(params || {}).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
        const qs = query.toString()
        return request<any>(`/admin/dashboard/sales${qs ? `?${qs}` : ''}`)
      },
      traffic: (params?: Record<string, string | number | boolean | undefined>) => {
        const query = new URLSearchParams(Object.entries(params || {}).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
        const qs = query.toString()
        return request<any>(`/admin/dashboard/traffic${qs ? `?${qs}` : ''}`)
      },
      topProducts: (params?: Record<string, string | number | boolean | undefined>) => {
        const query = new URLSearchParams(Object.entries(params || {}).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
        const qs = query.toString()
        return request<any[]>(`/admin/dashboard/top-products${qs ? `?${qs}` : ''}`)
      },
      recentActivity: () => request<any>('/admin/dashboard/recent-activity'),
    },
    analytics: {
      profit: (params?: Record<string, string | number | boolean | undefined>) => {
        const query = new URLSearchParams(Object.entries(params || {}).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
        const qs = query.toString()
        return request<any>(`/admin/analytics/profit${qs ? `?${qs}` : ''}`)
      },
    },
    report: (type: string, filename: string, params?: Record<string, string | number | boolean | undefined>) => {
      const query = new URLSearchParams(Object.entries(params || {}).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
      const qs = query.toString()
      return requestCsv(`/admin/reports/${type}${qs ? `?${qs}` : ''}`, filename)
    },
    auditLogs: (params?: Record<string, string | number | boolean | undefined>) => {
      const query = new URLSearchParams(Object.entries(params || {}).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
      const qs = query.toString()
      return request<any[]>(`/admin/audit-logs${qs ? `?${qs}` : ''}`)
    },
    settings: () => request<any>('/admin/settings'),
    updateSettings: (payload: unknown) => request<any>('/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }),
  },
  payments: {
    createOrder: (orderId: string) => request<{ orderId: string; amount: number; currency: string; keyId?: string }>('/payments/create-order', { method: 'POST', body: JSON.stringify({ orderId }) }),
    verify: (payload: { orderId: string; razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }) => request('/payments/verify', { method: 'POST', body: JSON.stringify(payload) }),
  },
}
