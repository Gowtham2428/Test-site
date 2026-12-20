import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import request from 'supertest'
import type { Express } from 'express'

// Point the app at an isolated test database before it is imported.
// Each test file gets its own database so parallel suites never interfere.
process.env.PORT ??= '4000'
process.env.NODE_ENV ??= 'test'
process.env.MONGODB_URI ??= `mongodb://127.0.0.1:27017/mipri-nature-test-${process.pid}-${Date.now()}`
process.env.JWT_ACCESS_SECRET ??= 'test-access-secret-that-is-long-enough-12345'
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-that-is-long-enough-12345'
process.env.FRONTEND_URL ??= 'http://localhost:5173'

export async function getApp(): Promise<Express> {
  const { app } = await import('../../src/app.js')
  return app
}

export async function connectTestDb(): Promise<void> {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGODB_URI!)
  }
}

export async function clearDb(): Promise<void> {
  const collections = await mongoose.connection.db!.collections()
  await Promise.all(collections.map((collection) => collection.deleteMany({})))
}

export async function closeTestDb(): Promise<void> {
  await mongoose.disconnect()
}

/** Create a user directly in the database and return an agent holding its auth cookies. */
export async function createUserAgent(app: Express, overrides: { name?: string; email?: string; password?: string; role?: 'customer' | 'admin'; accountStatus?: 'active' | 'suspended' } = {}) {
  const { User } = await import('../../src/models/User.js')
  const password = overrides.password ?? 'Password123!'
  const user = await User.create({
    name: overrides.name ?? 'Test User',
    email: overrides.email ?? `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`,
    password: await bcrypt.hash(password, 4),
    role: overrides.role ?? 'customer',
    accountStatus: overrides.accountStatus ?? 'active',
  })
  const agent = request.agent(app)
  const response = await agent.post('/api/auth/login').send({ email: user.email, password })
  return { user, agent, loginResponse: response }
}

