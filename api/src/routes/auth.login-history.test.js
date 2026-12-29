process.env.DATABASE_URL ??= 'postgresql://listify:listify@127.0.0.1:1/listify_test'

import {
  after, before, describe, test
} from 'node:test'
import assert from 'node:assert'
import {
  eq, inArray
} from 'drizzle-orm'
import { buildApp } from '../app.js'
import { db } from '../db/index.js'
import {
  users, loginEvents
} from '../db/schema.js'
import {
  parseUserAgent,
  purgeExpiredLoginEvents,
  LOGIN_EVENT_RETENTION_DAYS
} from '../services/auth.service.js'
import { createOAuthCode } from '../services/google.service.js'
import {createLoginThrottle} from '../services/login-throttle.js'
import { loginThrottle } from '../services/login-throttle.js'

let app
const userIds = []
const savedEnv = {}
const password = 'password123'

function setEnv(key, value) {
  if (!(key in savedEnv)) savedEnv[key] = process.env[key]
  if (value === undefined) delete process.env[key]
  else process.env[key] = value
}

function uniqueEmail(label) {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function post(path, payload, {
  ip, userAgent, token 
} = {}) {
  return app.inject({
    method: 'POST',
    url: path,
    headers: {
      ...(ip ? { 'x-forwarded-for': ip } : {}),
      ...(userAgent ? { 'user-agent': userAgent } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    payload,
  })
}

async function registerUser(label, options = {}) {
  const email = uniqueEmail(label)
  const response = await post('/api/auth/register', {
    email,
    password 
  }, options)
  assert.strictEqual(response.statusCode, 201, response.body)
  const user = response.json().user
  userIds.push(user.id)
  return {
    email,
    user,
    accessToken: response.json().accessToken,
  }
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
  loginThrottle.clear()
  if (userIds.length) {
    await db.delete(users).where(inArray(users.id, userIds))
  }
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

describe('user-agent compression', () => {
  test('extracts browser, OS and device type', () => {
    assert.deepStrictEqual(
      parseUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'),
      {
        browser: 'Chrome',
        os: 'Windows',
        deviceType: 'desktop',
      }
    )
    assert.deepStrictEqual(
      parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'),
      {
        browser: 'Safari',
        os: 'iOS',
        deviceType: 'mobile',
      }
    )
    assert.deepStrictEqual(parseUserAgent(''), {
      browser: null,
      os: null,
      deviceType: 'unknown',
    })
  })
})

describe('per-account login throttle', () => {
  test('locks an account after repeated failures and unlocks after the window', () => {
    const throttle = createLoginThrottle({
      maxFailures: 2,
      windowMs: 1000,
      lockMs: 5000,
    })
    const now = 10000

    assert.strictEqual(throttle.check('user@example.com', now).allowed, true)
    throttle.recordFailure('user@example.com', now)
    assert.strictEqual(throttle.check('user@example.com', now + 100).allowed, true)

    const locked = throttle.recordFailure('user@example.com', now + 200)
    assert.strictEqual(locked.locked, true)

    const blocked = throttle.check('user@example.com', now + 300)
    assert.strictEqual(blocked.allowed, false)
    assert.strictEqual(blocked.retryAfterMs, 4900)
    assert.strictEqual(throttle.check('other@example.com', now + 300).allowed, true)

    assert.strictEqual(throttle.check('user@example.com', now + 5300).allowed, true)
  })

  test('a successful login resets failure counting', () => {
    const throttle = createLoginThrottle({
      maxFailures: 3,
      windowMs: 60000,
      lockMs: 60000,
    })
    const now = 1000
    throttle.recordFailure('user@example.com', now)
    throttle.recordFailure('user@example.com', now + 1)
    throttle.reset('user@example.com')

    throttle.recordFailure('user@example.com', now + 2)
    throttle.recordFailure('user@example.com', now + 3)
    assert.strictEqual(throttle.check('user@example.com', now + 4).allowed, true)
  })

  test('login route locks the account across IPs without blocking other accounts', async () => {
    const { email } = await registerUser('throttle-target')
    const other = await registerUser('throttle-other')

    for (let attempt = 1; attempt <= 5; attempt++) {
      const response = await post('/api/auth/login', {
        email,
        password: 'wrong-password',
      }, { ip: `192.0.2.${attempt}` })
      assert.strictEqual(response.statusCode, 401, `attempt ${attempt}`)
      assert.strictEqual(response.json().error, 'INVALID_CREDENTIALS')
    }

    const locked = await post('/api/auth/login', {
      email,
      password,
    }, { ip: '192.0.2.100' })
    assert.strictEqual(locked.statusCode, 429)
    assert.strictEqual(locked.json().error, 'RATE_LIMITED')
    assert.ok(Number(locked.headers['retry-after']) > 0)

    const otherAccount = await post('/api/auth/login', {
      email: other.email,
      password: 'wrong-password',
    }, { ip: '192.0.2.5' })
    assert.strictEqual(otherAccount.statusCode, 401)
    assert.strictEqual(otherAccount.json().error, 'INVALID_CREDENTIALS')
  })

  test('successful login clears the account failure counter', async () => {
    const { email } = await registerUser('throttle-reset')
    const ip = '192.0.2.200'

    for (let attempt = 1; attempt <= 4; attempt++) {
      const response = await post('/api/auth/login', {
        email,
        password: 'wrong-password',
      }, { ip })
      assert.strictEqual(response.statusCode, 401, `attempt ${attempt}`)
    }

    const ok = await post('/api/auth/login', {
      email,
      password 
    }, { ip })
    assert.strictEqual(ok.statusCode, 200, ok.body)

    for (let attempt = 1; attempt <= 4; attempt++) {
      const response = await post('/api/auth/login', {
        email,
        password: 'wrong-password',
      }, { ip })
      assert.strictEqual(response.statusCode, 401, `after reset attempt ${attempt}`)
    }

    const stillAllowed = await post('/api/auth/login', {
      email,
      password 
    }, { ip })
    assert.strictEqual(stillAllowed.statusCode, 200, stillAllowed.body)
  })
})

describe('login history', () => {
  test('records password, register and Google sign-ins with IP and device', async () => {
    const chromeWindows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    const firefoxLinux = 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'
    const safariIos = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'

    const account = await registerUser('history', {
      ip: '198.51.100.10',
      userAgent: chromeWindows,
    })
    await wait(10)

    const login = await post('/api/auth/login', {
      email: account.email,
      password,
    }, {
      ip: '203.0.113.25, 10.0.0.1',
      userAgent: firefoxLinux,
    })
    assert.strictEqual(login.statusCode, 200, login.body)
    await wait(10)

    const code = await createOAuthCode(account.user.id)
    const googleExchange = await post('/api/auth/google/exchange', { code }, {
      ip: '198.51.100.30',
      userAgent: safariIos,
    })
    assert.strictEqual(googleExchange.statusCode, 200, googleExchange.body)

    const unauthorized = await app.inject({
      method: 'GET',
      url: '/api/auth/login-history',
    })
    assert.strictEqual(unauthorized.statusCode, 401)

    const history = await app.inject({
      method: 'GET',
      url: '/api/auth/login-history',
      headers: { authorization: `Bearer ${account.accessToken}` },
    })
    assert.strictEqual(history.statusCode, 200, history.body)
    const events = history.json()
    assert.strictEqual(events.length, 3)

    assert.strictEqual(events[0].source, 'google')
    assert.strictEqual(events[0].ip, '198.51.100.30')
    assert.strictEqual(events[0].browser, 'Safari')
    assert.strictEqual(events[0].os, 'iOS')
    assert.strictEqual(events[0].deviceType, 'mobile')

    const loginEvent = events.find(event => event.ip === '203.0.113.25')
    assert.ok(loginEvent)
    assert.strictEqual(loginEvent.source, 'password')
    assert.strictEqual(loginEvent.browser, 'Firefox')
    assert.strictEqual(loginEvent.os, 'Linux')
    assert.strictEqual(loginEvent.deviceType, 'desktop')

    const registerEvent = events.find(event => event.ip === '198.51.100.10')
    assert.ok(registerEvent)
    assert.strictEqual(registerEvent.source, 'password')
    assert.strictEqual(registerEvent.browser, 'Chrome')
    assert.strictEqual(registerEvent.os, 'Windows')
  })

  test('hides and purges events older than the 90-day retention window', async () => {
    const account = await registerUser('history-retention', {ip: '198.51.100.40',})
    const oldDate = new Date(
      Date.now() - (LOGIN_EVENT_RETENTION_DAYS + 1) * 24 * 60 * 60 * 1000
    )
    const recentDate = new Date(
      Date.now() - (LOGIN_EVENT_RETENTION_DAYS - 1) * 24 * 60 * 60 * 1000
    )

    const [oldEvent, recentEvent] = await db
      .insert(loginEvents)
      .values([
        {
          userId: account.user.id,
          ip: '198.51.100.41',
          source: 'password',
          createdAt: oldDate,
        },
        {
          userId: account.user.id,
          ip: '198.51.100.42',
          source: 'google',
          createdAt: recentDate,
        },
      ])
      .returning()

    const history = await app.inject({
      method: 'GET',
      url: '/api/auth/login-history',
      headers: { authorization: `Bearer ${account.accessToken}` },
    })
    assert.strictEqual(history.statusCode, 200, history.body)
    const ips = history.json().map(event => event.ip)
    assert.strictEqual(ips.includes('198.51.100.41'), false)
    assert.strictEqual(ips.includes('198.51.100.42'), true)

    await purgeExpiredLoginEvents()

    const remaining = await db
      .select({ id: loginEvents.id })
      .from(loginEvents)
      .where(inArray(loginEvents.id, [oldEvent.id, recentEvent.id]))
    assert.deepStrictEqual(remaining.map(row => row.id), [recentEvent.id])
  })

  test('deleting a user removes their login history', async () => {
    const account = await registerUser('history-cascade', {ip: '198.51.100.50',})
    const beforeDelete = await db
      .select({ id: loginEvents.id })
      .from(loginEvents)
      .where(eq(loginEvents.userId, account.user.id))
    assert.ok(beforeDelete.length > 0)

    await db.delete(users).where(eq(users.id, account.user.id))
    const afterDelete = await db
      .select({ id: loginEvents.id })
      .from(loginEvents)
      .where(eq(loginEvents.userId, account.user.id))
    assert.strictEqual(afterDelete.length, 0)
  })
})
