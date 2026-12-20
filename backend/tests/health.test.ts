import assert from 'node:assert/strict'
import { test } from 'node:test'
import request from 'supertest'

process.env.PORT ??= '4000'; process.env.NODE_ENV ??= 'test'; process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/mipri-nature-test'; process.env.JWT_ACCESS_SECRET ??= 'test-access-secret-that-is-long-enough-12345'; process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-that-is-long-enough-12345'; process.env.FRONTEND_URL ??= 'http://localhost:5173'
const { app } = await import('../src/app.js')

test('health endpoint returns the API contract', async () => { const response = await request(app).get('/api/health'); assert.equal(response.status, 200); assert.equal(response.body.success, true); assert.equal(response.body.data.service, 'mipri-nature-backend') })
test('unknown routes return a consistent error response', async () => { const response = await request(app).get('/api/does-not-exist'); assert.equal(response.status, 404); assert.equal(response.body.success, false) })
