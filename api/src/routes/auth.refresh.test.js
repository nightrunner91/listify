process.env.DATABASE_URL ??= 'postgresql://listify:listify@127.0.0.1:1/listify_test'

import {
  after, before, describe, test
} from 'node:test'
import assert from 'node:assert'
import {
  and, eq, lt
} from 'drizzle-orm'
import bcrypt from 'bcrypt'
import { buildApp } from '../app.js'
import { db } from '../db/index.js'
import {
  refreshTokens, users 
} from '../db/schema.js'
import { createOAuthCode } from '../services/google.service.js'

let app
let userId
let email
const password = 'password123'
const savedEnv = {}

function setEnv(key, value) {
  if (!(key in savedEnv)) savedEnv[key] = process.env[key]
  if (value === undefined) delete process.env[key]
  else process.env[key] = value
}

function cookie(response, name) {
  return response.cookies.find(c => c.name === name)
}

function refreshWith(token) {
  return app.inject({
    method: 'POST',
    url: '/api/auth/refresh',
    payload: {},
    cookies: { listify_refresh: token },
  })
}

before(async () => {
  setEnv('NODE_ENV', 'production')
  setEnv('SWAGGER_ENABLED', 'false')
  setEnv('ALTCHA_HMAC_SECRET', undefined)
  setEnv('API_PUBLIC_URL', 'https://api.example.com')
  setEnv('JWT_REFRESH_EXPIRES_IN', undefined)
  email = `refresh-test-${Date.now()}@example.com`
  app = await buildApp()
})

after(async () => {
  await app?.close()
  if (userId) {
    await db.delete(users).where(eq(users.id, userId))
  }
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

describe('refresh token stays in the httpOnly cookie', () => {
  test('register and login return only the access token and set a 30-day cookie', async () => {
    const register = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email,
        password
      },
    })
    assert.strictEqual(register.statusCode, 201, register.body)
    userId = register.json().user.id
    assert.ok(register.json().accessToken)
    assert.strictEqual('refreshToken' in register.json(), false)
    assert.strictEqual(cookie(register, 'listify_uid'), undefined)

    const registerCookie = cookie(register, 'listify_refresh')
    assert.ok(registerCookie?.value)
    const setCookie = register.headers['set-cookie']
    const refreshHeader = Array.isArray(setCookie)
      ? setCookie.find(value => value.startsWith('listify_refresh='))
      : setCookie
    assert.match(refreshHeader, /HttpOnly/i)
    assert.match(refreshHeader, /Secure/i)
    assert.match(refreshHeader, /SameSite=None/i)
    assert.match(refreshHeader, /Max-Age=2592000/i)

    const login = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email,
        password
      },
    })
    assert.strictEqual(login.statusCode, 200, login.body)
    assert.ok(login.json().accessToken)
    assert.strictEqual('refreshToken' in login.json(), false)
    assert.ok(cookie(login, 'listify_refresh')?.value)
    assert.strictEqual(cookie(login, 'listify_uid'), undefined)
  })

  test('refresh reads only the cookie, rotates it and omits it from the body', async () => {
    const login = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email,
        password
      },
    })
    const original = cookie(login, 'listify_refresh').value

    const refreshed = await refreshWith(original)
    assert.strictEqual(refreshed.statusCode, 200, refreshed.body)
    assert.ok(refreshed.json().accessToken)
    assert.strictEqual('refreshToken' in refreshed.json(), false)

    const rotated = cookie(refreshed, 'listify_refresh').value
    assert.ok(rotated)
    assert.notStrictEqual(rotated, original)

    const bodyOnly = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      payload: { refreshToken: rotated },
    })
    assert.strictEqual(bodyOnly.statusCode, 401)
    assert.strictEqual(cookie(bodyOnly, 'listify_refresh'), undefined)

    // The rotated parent stays usable only for the short concurrency grace window.
    await db
      .update(refreshTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(and(eq(refreshTokens.userId, userId), lt(refreshTokens.expiresAt, new Date(Date.now() + 5 * 60_000))))

    const reused = await refreshWith(original)
    assert.strictEqual(reused.statusCode, 401)

    const missing = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      payload: {},
    })
    assert.strictEqual(missing.statusCode, 401)
  })

  test('concurrent refreshes with the same cookie all succeed during the grace window', async () => {
    const login = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email,
        password
      },
    })
    const original = cookie(login, 'listify_refresh').value

    const responses = await Promise.all(
      Array.from({ length: 4 }, () => refreshWith(original))
    )
    for (const response of responses) {
      assert.strictEqual(response.statusCode, 200, response.body)
      assert.ok(response.json().accessToken)
      const rotated = cookie(response, 'listify_refresh')
      assert.ok(rotated?.value)
      assert.notStrictEqual(rotated.value, original)
    }

    const next = await refreshWith(cookie(responses[0], 'listify_refresh').value)
    assert.strictEqual(next.statusCode, 200, next.body)
  })

  test('legacy opaque refresh tokens are rejected even with the uid cookie', async () => {
    const opaqueToken = `legacy-opaque-${Date.now()}`
    const [row] = await db
      .insert(refreshTokens)
      .values({
        userId,
        tokenHash: await bcrypt.hash(opaqueToken, 10),
        expiresAt: new Date(Date.now() + 60_000),
      })
      .returning({ id: refreshTokens.id })

    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      payload: {},
      cookies: {
        listify_refresh: opaqueToken,
        listify_uid: String(userId),
      },
    })

    await db.delete(refreshTokens).where(eq(refreshTokens.id, row.id))

    assert.strictEqual(response.statusCode, 401)
    assert.strictEqual(response.json().error, 'INVALID_REFRESH_TOKEN')
    assert.strictEqual(cookie(response, 'listify_refresh'), undefined)
  })

  test('Google exchange returns only the access token and sets the cookie', async () => {
    const code = await createOAuthCode(userId)
    const exchange = await app.inject({
      method: 'POST',
      url: '/api/auth/google/exchange',
      payload: { code },
    })
    assert.strictEqual(exchange.statusCode, 200, exchange.body)
    assert.ok(exchange.json().accessToken)
    assert.ok(exchange.json().user)
    assert.strictEqual('refreshToken' in exchange.json(), false)
    assert.ok(cookie(exchange, 'listify_refresh')?.value)
  })
})
