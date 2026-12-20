import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { clearDb, closeTestDb, connectTestDb, createUserAgent, getApp } from './helpers/test-setup.js'
import type { Express } from 'express'

let app: Express

before(async () => { await connectTestDb(); app = await getApp() })
beforeEach(async () => { await clearDb() })
after(async () => { await closeTestDb() })

async function setupProduct() {
  const { Category } = await import('../src/models/Category.js')
  const category = await Category.create({ name: 'Face Care', slug: 'face-care' })
  const { user: admin, agent } = await createUserAgent(app, { role: 'admin', name: 'Admin Alice' })
  const base = { name: 'Rose Polish', slug: 'rose-polish', description: 'A gentle rose face polish for daily use.', sku: 'MN-ROSE', category: category._id.toString(), productType: 'finished-product', price: 540, stock: 10 }
  return { category, admin, agent, base }
}

test('admin can create a product and the response is well-formed', async () => {
  const { agent, base } = await setupProduct()
  const response = await agent.post('/api/admin/products').send(base)
  assert.equal(response.status, 201)
  assert.equal(response.body.success, true)
  assert.equal(response.body.data.name, 'Rose Polish')
})

test('product creation is validated (400) and duplicate SKUs are rejected (409)', async () => {
  const { agent, base } = await setupProduct()
  const invalid = await agent.post('/api/admin/products').send({ ...base, name: 'x', price: -5 })
  assert.equal(invalid.status, 400)

  await agent.post('/api/admin/products').send(base)
  const duplicate = await agent.post('/api/admin/products').send({ ...base, slug: 'rose-polish-2' })
  assert.equal(duplicate.status, 409)
  assert.match(duplicate.body.message, /SKU/i)
})

test('a non-admin cannot create products (403)', async () => {
  const { base } = await setupProduct()
  const { agent: customer } = await createUserAgent(app, { role: 'customer' })
  const response = await customer.post('/api/admin/products').send(base)
  assert.equal(response.status, 403)
})

test('admin can update a product but cannot overwrite computed rating fields', async () => {
  const { agent, base } = await setupProduct()
  const created = await agent.post('/api/admin/products').send(base)
  const id = created.body.data._id

  const updated = await agent.put(`/api/admin/products/${id}`).send({ price: 499, averageRating: 5, reviewCount: 999 })
  assert.equal(updated.status, 200)
  assert.equal(updated.body.data.price, 499)
  assert.equal(updated.body.data.averageRating, 0)
  assert.equal(updated.body.data.reviewCount, 0)
})

test('stock adjustment records a stock movement and blocks negative stock', async () => {
  const { agent, base } = await setupProduct()
  const created = await agent.post('/api/admin/products').send(base)
  const id = created.body.data._id

  const added = await agent.patch(`/api/admin/inventory/${id}`).send({ adjustmentType: 'add', quantity: 15, reason: 'Restock' })
  assert.equal(added.status, 200)
  assert.equal(added.body.data.product.stock, 25)

  const negative = await agent.patch(`/api/admin/inventory/${id}`).send({ adjustmentType: 'subtract', quantity: 999, reason: 'Oops' })
  assert.equal(negative.status, 400)

  const movements = await agent.get(`/api/admin/inventory/movements?productId=${id}`)
  assert.equal(movements.status, 200)
  assert.ok(movements.body.data.length >= 1)
})

test('order status follows the lifecycle and rejects invalid jumps', async () => {
  const { Order } = await import('../src/models/Order.js')
  const { agent } = await createUserAgent(app, { role: 'admin' })
  const { user: customer } = await createUserAgent(app, { role: 'customer' })
  const order = await Order.create({
    user: customer._id,
    orderNumber: `MN-TEST-${Date.now()}`,
    items: [{ product: customer._id, name: 'Item', slug: 'item', price: 100, quantity: 1, costPrice: 40 }],
    shippingAddress: { name: 'A', line1: 'Line', city: 'City', state: 'State', postalCode: '400001', country: 'India' },
    subtotal: 100, discount: 0, shippingCharge: 0, tax: 0, totalAmount: 100,
    paymentMethod: 'cod', paymentStatus: 'Pending', orderStatus: 'Pending',
  })

  const invalid = await agent.put(`/api/admin/orders/${order._id}/status`).send({ status: 'Delivered' })
  assert.equal(invalid.status, 400)

  const confirmed = await agent.put(`/api/admin/orders/${order._id}/status`).send({ status: 'Confirmed' })
  assert.equal(confirmed.status, 200)
  assert.equal(confirmed.body.data.orderStatus, 'Confirmed')
})
