import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import request from 'supertest'
import { clearDb, closeTestDb, connectTestDb, createUserAgent, getApp } from './helpers/test-setup.js'
import type { Express } from 'express'

let app: Express

before(async () => { await connectTestDb(); app = await getApp() })
beforeEach(async () => { await clearDb() })
after(async () => { await closeTestDb() })

test('review moderation publishes a review and updates the product rating aggregate', async () => {
  const { agent } = await createUserAgent(app, { role: 'admin' })
  const { Category } = await import('../src/models/Category.js')
  const { Product } = await import('../src/models/Product.js')
  const { Review } = await import('../src/models/Review.js')
  const category = await Category.create({ name: 'Oil', slug: 'oil' })
  const product = await Product.create({ name: 'Jojoba', slug: 'jojoba', description: 'A light carrier oil for daily use.', sku: 'MN-JOJ', category: category._id, productType: 'raw-ingredient', price: 490, stock: 5 })
  const { user: reviewer } = await createUserAgent(app, { role: 'customer' })
  const review = await Review.create({ user: reviewer._id, product: product._id, rating: 4, comment: 'Lovely oil', isApproved: false })

  const pending = await agent.get('/api/reviews/admin?status=pending')
  assert.equal(pending.status, 200)
  assert.equal(pending.body.data.length, 1)

  const approved = await agent.patch(`/api/reviews/admin/${review._id}`).send({ isApproved: true })
  assert.equal(approved.status, 200)

  const refreshed = await Product.findById(product._id).lean()
  assert.equal(refreshed?.reviewCount, 1)
  assert.equal(refreshed?.averageRating, 4)

  const deleted = await agent.delete(`/api/reviews/admin/${review._id}`)
  assert.equal(deleted.status, 200)
  const afterDelete = await Product.findById(product._id).lean()
  assert.equal(afterDelete?.reviewCount, 0)
})

test('review moderation requires an admin (403 for customers)', async () => {
  const { agent: customer } = await createUserAgent(app, { role: 'customer' })
  const response = await customer.get('/api/reviews/admin')
  assert.equal(response.status, 403)
})

test('coupon creation validates dates and enforces unique codes', async () => {
  const { agent } = await createUserAgent(app, { role: 'admin' })
  const valid = { code: 'SAVE20', discountType: 'percentage', discountValue: 20, minimumOrderAmount: 0, startDate: '2026-01-01', expiryDate: '2026-12-31', isActive: true }

  const badDates = await agent.post('/api/admin/coupons').send({ ...valid, code: 'BAD1', expiryDate: '2025-01-01' })
  assert.equal(badDates.status, 400)

  const created = await agent.post('/api/admin/coupons').send(valid)
  assert.equal(created.status, 201)

  const duplicate = await agent.post('/api/admin/coupons').send({ ...valid, startDate: '2026-02-01' })
  assert.equal(duplicate.status, 409)
})

test('store settings save and read back; the public endpoint exposes no secrets', async () => {
  const { agent } = await createUserAgent(app, { role: 'admin' })
  const payload = { storeName: 'Mipri Test', supportEmail: 'care@test.in', currency: 'INR', freeShippingThreshold: 1500, shippingFee: 50, lowStockDefault: 3 }
  const saved = await agent.put('/api/admin/settings').send(payload)
  assert.equal(saved.status, 200)
  assert.equal(saved.body.data.storeName, 'Mipri Test')

  const fetched = await agent.get('/api/admin/settings')
  assert.equal(fetched.status, 200)
  assert.equal(fetched.body.data.freeShippingThreshold, 1500)
  assert.equal(JSON.stringify(fetched.body).includes('JWT_ACCESS_SECRET'), false)

  const publicRes = await request(app).get('/api/settings/public')
  assert.equal(publicRes.status, 200)
  assert.equal(publicRes.body.data.storeName, 'Mipri Test')
  assert.equal('supportPassword' in publicRes.body.data, false)
})

test('admin accounts are protected from customer-status changes', async () => {
  const { agent } = await createUserAgent(app, { role: 'admin' })
  const { user: otherAdmin } = await createUserAgent(app, { role: 'admin' })
  const response = await agent.patch(`/api/admin/customers/${otherAdmin._id}/status`).send({ accountStatus: 'suspended' })
  assert.equal(response.status, 403)
})
