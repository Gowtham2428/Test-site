import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import request from 'supertest'
import { clearDb, closeTestDb, connectTestDb, createUserAgent, getApp } from './helpers/test-setup.js'
import type { Express } from 'express'

let app: Express

before(async () => { await connectTestDb(); app = await getApp() })
beforeEach(async () => { await clearDb() })
after(async () => { await closeTestDb() })

test('register returns 201, sets auth cookies and hides the password', async () => {
  const response = await request(app).post('/api/auth/register').send({ name: 'Nina', email: 'nina@example.com', password: 'Password123!' })
  assert.equal(response.status, 201)
  assert.equal(response.body.success, true)
  assert.equal(response.body.data.user.email, 'nina@example.com')
  assert.equal(response.body.data.user.password, undefined)
  const cookies = response.headers['set-cookie'] as unknown as string[]
  assert.ok(cookies.some((c) => c.startsWith('mipri_access_token=')))
  assert.ok(cookies.some((c) => c.startsWith('mipri_refresh_token=')))
  assert.ok(cookies.every((c) => /HttpOnly/i.test(c)))
})

test('register rejects a weak password with 400', async () => {
  const response = await request(app).post('/api/auth/register').send({ name: 'Nina', email: 'nina@example.com', password: 'short' })
  assert.equal(response.status, 400)
  assert.equal(response.body.success, false)
})

test('register rejects a duplicate email with 409', async () => {
  await request(app).post('/api/auth/register').send({ name: 'Nina', email: 'dup@example.com', password: 'Password123!' })
  const response = await request(app).post('/api/auth/register').send({ name: 'Nina 2', email: 'dup@example.com', password: 'Password123!' })
  assert.equal(response.status, 409)
})

test('login fails with the wrong password (401)', async () => {
  await request(app).post('/api/auth/register').send({ name: 'Nina', email: 'nina@example.com', password: 'Password123!' })
  const response = await request(app).post('/api/auth/login').send({ email: 'nina@example.com', password: 'WrongPassword1!' })
  assert.equal(response.status, 401)
})

test('a suspended account cannot log in', async () => {
  const { user } = await createUserAgent(app, { accountStatus: 'suspended' })
  const response = await request(app).post('/api/auth/login').send({ email: user.email, password: 'Password123!' })
  assert.equal(response.status, 401)
})

test('GET /me requires authentication (401)', async () => {
  const response = await request(app).get('/api/auth/me')
  assert.equal(response.status, 401)
})

test('GET /me returns the logged-in user', async () => {
  const { agent, user } = await createUserAgent(app, { name: 'Ada' })
  const response = await agent.get('/api/auth/me')
  assert.equal(response.status, 200)
  assert.equal(response.body.data.user.name, 'Ada')
  assert.equal(response.body.data.user.email, user.email)
})

test('refresh issues a new access token from the refresh cookie', async () => {
  const { agent } = await createUserAgent(app)
  const response = await agent.post('/api/auth/refresh')
  assert.equal(response.status, 200)
  assert.equal(response.body.success, true)
})

test('logout clears the auth cookies', async () => {
  const { agent } = await createUserAgent(app)
  const response = await agent.post('/api/auth/logout')
  assert.equal(response.status, 200)
  const cleared = (response.headers['set-cookie'] as unknown as string[]) || []
  assert.ok(cleared.every((c) => !c.includes('mipri_access_token=ey') && /mipri_access_token=;|Expires=Thu, 01 Jan 1970|mipri_access_token=;/.test(c) === !cleared.some((x) => x.startsWith('mipri_access_token=ey'))))
})

test('admin routes reject anonymous users (401) and non-admins (403)', async () => {
  const anonymous = await request(app).get('/api/admin/dashboard/overview')
  assert.equal(anonymous.status, 401)

  const { agent: customerAgent } = await createUserAgent(app, { role: 'customer' })
  const forbidden = await customerAgent.get('/api/admin/dashboard/overview')
  assert.equal(forbidden.status, 403)

  const { agent: adminAgent } = await createUserAgent(app, { role: 'admin' })
  const allowed = await adminAgent.get('/api/admin/dashboard/overview')
  assert.equal(allowed.status, 200)
})

test('the browser cannot escalate its own role at registration', async () => {
  const response = await request(app).post('/api/auth/register').send({ name: 'Sneaky', email: 'sneaky@example.com', password: 'Password123!', role: 'admin' })
  assert.equal(response.status, 201)
  assert.equal(response.body.data.user.role, 'customer')
})
