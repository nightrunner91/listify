process.env.DATABASE_URL ??= 'postgresql://listify:listify@127.0.0.1:1/listify_test'

import {
  after, before, describe, test
} from 'node:test'
import assert from 'node:assert'
import bcrypt from 'bcrypt'
import { eq } from 'drizzle-orm'
import { buildApp } from '../app.js'
import { db } from '../db/index.js'
import { users } from '../db/schema.js'
import { prehashPassword } from '../services/auth.service.js'

let app
const userIds = []
const savedEnv = {}

function setEnv(key, value) {
  if (!(key in savedEnv)) savedEnv[key] = process.env[key]
  if (value === undefined) delete process.env[key]
  else process.env[key] = value
}

function register(email, password) {
  return app.inject({
    method: 'POST',
    url: '/api/auth/register',
    payload: {
      email,
      password
    },
  })
}

function login(email, password) {
  return app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: {
      email,
      password
    },
  })
}

before(async () => {
  setEnv('NODE_ENV', 'production')
  setEnv('SWAGGER_ENABLED', 'false')
  setEnv('ALTCHA_HMAC_SECRET', undefined)
  setEnv('API_PUBLIC_URL', 'https://api.example.com')
  app = await buildApp()
})

after(async () => {
  await app?.close()
  for (const id of userIds) {
    await db.delete(users).where(eq(users.id, id))
  }
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

describe('password hashing beyond the bcrypt 72-byte limit', () => {
  test('passwords longer than 72 bytes are compared in full', async () => {
    const email = `long-password-${Date.now()}@example.com`
    const prefix = 'a'.repeat(72)
    const password = `${prefix}-tail-one`
    const differentTail = `${prefix}-tail-two`

    assert.notStrictEqual(prehashPassword(password), prehashPassword(differentTail))

    const created = await register(email, password)
    assert.strictEqual(created.statusCode, 201, created.body)
    userIds.push(created.json().user.id)

    const [stored] = await db
      .select({ password: users.password })
      .from(users)
      .where(eq(users.email, email))
    assert.ok(stored.password.startsWith('sha256$'))

    const ok = await login(email, password)
    assert.strictEqual(ok.statusCode, 200, ok.body)

    const mismatch = await login(email, differentTail)
    assert.strictEqual(mismatch.statusCode, 401)
    assert.strictEqual(mismatch.json().error, 'INVALID_CREDENTIALS')
  })

  test('Cyrillic passwords use UTF-8 bytes, not character count', async () => {
    const email = `cyrillic-password-${Date.now()}@example.com`
    // 36 Cyrillic characters = 72 UTF-8 bytes; the tail pushes it past the bcrypt cap.
    const prefix = 'я'.repeat(36)
    const password = `${prefix}хвост`
    const differentTail = `${prefix}другой`
    assert.ok(password.length < 72, 'still under 72 characters')
    assert.ok(Buffer.byteLength(password, 'utf8') > 72, 'over 72 UTF-8 bytes')

    const created = await register(email, password)
    assert.strictEqual(created.statusCode, 201, created.body)
    userIds.push(created.json().user.id)

    const ok = await login(email, password)
    assert.strictEqual(ok.statusCode, 200, ok.body)

    const mismatch = await login(email, differentTail)
    assert.strictEqual(mismatch.statusCode, 401)
    assert.strictEqual(mismatch.json().error, 'INVALID_CREDENTIALS')
  })

  test('existing raw-bcrypt hashes still log in and are upgraded', async () => {
    const email = `legacy-password-${Date.now()}@example.com`
    const password = 'legacy-password-123'
    const legacyHash = await bcrypt.hash(password, 4)

    const [user] = await db
      .insert(users)
      .values({
        email,
        password: legacyHash,
        username: `User-${Date.now()}`,
        handle: `legacy-${Date.now()}`,
      })
      .returning({ id: users.id })
    userIds.push(user.id)

    const ok = await login(email, password)
    assert.strictEqual(ok.statusCode, 200, ok.body)

    const [upgraded] = await db
      .select({ password: users.password })
      .from(users)
      .where(eq(users.id, user.id))
    assert.ok(upgraded.password.startsWith('sha256$'))

    const secondLogin = await login(email, password)
    assert.strictEqual(secondLogin.statusCode, 200, secondLogin.body)

    const wrong = await login(email, 'wrong-password')
    assert.strictEqual(wrong.statusCode, 401)
  })

  test('passwords over 128 characters are rejected by validation', async () => {
    const email = `too-long-password-${Date.now()}@example.com`
    const tooLong = 'a'.repeat(129)

    const created = await register(email, tooLong)
    assert.strictEqual(created.statusCode, 400)
    assert.strictEqual(created.json().error, 'VALIDATION_ERROR')

    const attemptedLogin = await login(email, tooLong)
    assert.strictEqual(attemptedLogin.statusCode, 400)
    assert.strictEqual(attemptedLogin.json().error, 'VALIDATION_ERROR')
  })
})
