process.env.DATABASE_URL ??= 'postgresql://listify:listify@127.0.0.1:1/listify_test'

import {
  after, before, describe, test
} from 'node:test'
import assert from 'node:assert'
import {
  and, eq, lt
} from 'drizzle-orm'
import { buildApp } from '../app.js'
import { db } from '../db/index.js'
import {
  refreshTokens, users
} from '../db/schema.js'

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
  email = `sessions-test-${Date.now()}@example.com`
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

describe('multiple live sessions', () => {
  test('each sign-in keeps its own refresh token and rotation is isolated', async () => {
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
    const registerCookie = cookie(register, 'listify_refresh')
    assert.ok(registerCookie?.value, 'register sets refresh cookie')

    const firstLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email,
        password 
      },
    })
    assert.strictEqual(firstLogin.statusCode, 200, firstLogin.body)
    const firstCookie = cookie(firstLogin, 'listify_refresh')
    assert.ok(firstCookie?.value, 'first login sets refresh cookie')

    const secondLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email,
        password 
      },
    })
    assert.strictEqual(secondLogin.statusCode, 200, secondLogin.body)
    const secondCookie = cookie(secondLogin, 'listify_refresh')
    assert.ok(secondCookie?.value, 'second login sets refresh cookie')
    assert.notStrictEqual(secondCookie.value, firstCookie.value)

    // Register session, first device and second device survive concurrent sign-ins.
    const fromRegister = await refreshWith(registerCookie.value)
    assert.strictEqual(fromRegister.statusCode, 200, fromRegister.body)

    const fromFirst = await refreshWith(firstCookie.value)
    assert.strictEqual(fromFirst.statusCode, 200, fromFirst.body)
    const rotatedFirst = cookie(fromFirst, 'listify_refresh')
    assert.ok(rotatedFirst?.value)

    // Rotating the first device must not invalidate the second device.
    const fromSecond = await refreshWith(secondCookie.value)
    assert.strictEqual(fromSecond.statusCode, 200, fromSecond.body)
    const rotatedSecond = cookie(fromSecond, 'listify_refresh')
    assert.ok(rotatedSecond?.value)

    // Once the rotation grace window has passed, reusing an already rotated token is rejected.
    await db
      .update(refreshTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(and(eq(refreshTokens.userId, userId), lt(refreshTokens.expiresAt, new Date(Date.now() + 5 * 60_000))))

    const reused = await refreshWith(firstCookie.value)
    assert.strictEqual(reused.statusCode, 401)

    // Global logout ends every session.
    const logout = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { authorization: `Bearer ${secondLogin.json().accessToken}` },
    })
    assert.strictEqual(logout.statusCode, 204)

    for (const token of [rotatedFirst.value, rotatedSecond.value]) {
      const afterLogout = await refreshWith(token)
      assert.strictEqual(afterLogout.statusCode, 401)
    }
  })

  test('existing auth failures still behave as before', async () => {
    const badLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email,
        password: 'wrong-password' 
      },
    })
    assert.strictEqual(badLogin.statusCode, 401)
    assert.strictEqual(badLogin.json().error, 'INVALID_CREDENTIALS')

    const badRefresh = await refreshWith('not-a-real-token')
    assert.strictEqual(badRefresh.statusCode, 401)
  })
})
