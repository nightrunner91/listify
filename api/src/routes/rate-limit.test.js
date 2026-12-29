process.env.DATABASE_URL ??= 'postgresql://listify:listify@127.0.0.1:1/listify_test'

import {
  after, before, describe, test
} from 'node:test'
import assert from 'node:assert'
import { parseTrustProxy } from '../config/rate-limit.js'

const { buildApp } = await import('../app.js')

let app
const savedEnv = {}

function setEnv (key, value) {
  if (!(key in savedEnv)) savedEnv[key] = process.env[key]
  if (value === undefined) delete process.env[key]
  else process.env[key] = value
}

function injectFrom (clientIp, options) {
  return app.inject({
    ...options,
    headers: {
      ...(options.headers ?? {}),
      'x-forwarded-for': clientIp,
    },
  })
}

before(async () => {
  setEnv('NODE_ENV', 'production')
  setEnv('SWAGGER_ENABLED', 'false')
  setEnv('ALTCHA_HMAC_SECRET', undefined)
  setEnv('API_PUBLIC_URL', 'https://api.example.com')
  setEnv('TRUST_PROXY', undefined)
  app = await buildApp()
})

after(async () => {
  await app?.close()
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

describe('trustProxy parsing', () => {
  test('trusts the Railway edge in production by default', () => {
    assert.strictEqual(parseTrustProxy(null, 'production'), true)
    assert.strictEqual(parseTrustProxy('', 'production'), true)
  })

  test('disables trustProxy outside production by default', () => {
    assert.strictEqual(parseTrustProxy(null, 'development'), false)
    assert.strictEqual(parseTrustProxy('', 'development'), false)
  })

  test('supports explicit boolean values and trusted proxy ranges', () => {
    assert.strictEqual(parseTrustProxy('false', 'production'), false)
    assert.strictEqual(parseTrustProxy('true', 'development'), true)
    assert.strictEqual(parseTrustProxy('127.0.0.1,10.0.0.0/8', 'production'), '127.0.0.1,10.0.0.0/8')
  })
})

describe('rate limiting', () => {
  test('login limit decrements headers and returns 429 on the 21st request', async () => {
    const clientIp = '203.0.113.10'
    const request = () => injectFrom(clientIp, {
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email: 'not-an-email',
        password: 'wrong-password',
      },
    })

    for (let attempt = 1; attempt <= 20; attempt++) {
      const response = await request()
      assert.strictEqual(response.statusCode, 400, `attempt ${attempt}`)
      assert.strictEqual(response.headers['x-ratelimit-limit'], '20')
      assert.strictEqual(response.headers['x-ratelimit-remaining'], String(20 - attempt))
    }

    const limited = await request()
    assert.strictEqual(limited.statusCode, 429)
    assert.strictEqual(limited.headers['x-ratelimit-limit'], '20')
    assert.strictEqual(limited.headers['x-ratelimit-remaining'], '0')
    assert.strictEqual(limited.json().error, 'RATE_LIMITED')

    const otherClient = await injectFrom('203.0.113.11', {
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email: 'not-an-email',
        password: 'wrong-password',
      },
    })
    assert.strictEqual(otherClient.statusCode, 400)
    assert.strictEqual(otherClient.headers['x-ratelimit-remaining'], '19')
  })

  test('keys limits by the X-Forwarded-For client IP set by the edge', async () => {
    const login = (forwardedFor) => app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { 'x-forwarded-for': forwardedFor },
      payload: {
        email: 'not-an-email',
        password: 'wrong-password',
      },
    })

    const first = await login('203.0.113.30, 198.51.100.1')
    assert.strictEqual(first.statusCode, 400)
    assert.strictEqual(first.headers['x-ratelimit-remaining'], '19')

    const second = await login('203.0.113.30, 198.51.100.2')
    assert.strictEqual(second.statusCode, 400)
    assert.strictEqual(second.headers['x-ratelimit-remaining'], '18')

    const otherClient = await login('203.0.113.40')
    assert.strictEqual(otherClient.statusCode, 400)
    assert.strictEqual(otherClient.headers['x-ratelimit-remaining'], '19')
  })

  test('global limit uses the real client IP and returns 429 on the 201st request', async () => {
    const clientIp = '203.0.113.50'
    const request = () => injectFrom(clientIp, {
      method: 'GET',
      url: '/api/auth/providers',
    })

    const first = await request()
    assert.strictEqual(first.statusCode, 200)
    assert.strictEqual(first.headers['x-ratelimit-limit'], '200')
    assert.strictEqual(first.headers['x-ratelimit-remaining'], '199')

    const second = await request()
    assert.strictEqual(second.statusCode, 200)
    assert.strictEqual(second.headers['x-ratelimit-remaining'], '198')

    for (let attempt = 3; attempt <= 200; attempt++) {
      const response = await request()
      assert.strictEqual(response.statusCode, 200, `attempt ${attempt}`)
    }

    const limited = await request()
    assert.strictEqual(limited.statusCode, 429)
    assert.strictEqual(limited.headers['x-ratelimit-remaining'], '0')
    assert.strictEqual(limited.json().error, 'RATE_LIMITED')

    const otherClient = await injectFrom('203.0.113.51', {
      method: 'GET',
      url: '/api/auth/providers',
    })
    assert.strictEqual(otherClient.statusCode, 200)
    assert.strictEqual(otherClient.headers['x-ratelimit-remaining'], '199')
  })

  test('OAuth public endpoints are rate limited', async () => {
    const registerRequest = () => injectFrom('203.0.113.70', {
      method: 'POST',
      url: '/api/oauth/register',
      payload: {},
    })

    for (let attempt = 1; attempt <= 10; attempt++) {
      const response = await registerRequest()
      assert.strictEqual(response.statusCode, 400, `register attempt ${attempt}`)
      assert.strictEqual(response.headers['x-ratelimit-remaining'], String(10 - attempt))
    }
    const registerLimited = await registerRequest()
    assert.strictEqual(registerLimited.statusCode, 429)

    const tokenRequest = () => injectFrom('203.0.113.71', {
      method: 'POST',
      url: '/api/oauth/token',
      payload: { grant_type: 'unsupported' },
    })
    const firstToken = await tokenRequest()
    assert.strictEqual(firstToken.statusCode, 400)
    assert.strictEqual(firstToken.headers['x-ratelimit-limit'], '60')
    assert.strictEqual(firstToken.headers['x-ratelimit-remaining'], '59')

    const authorizeRequest = () => injectFrom('203.0.113.72', {
      method: 'GET',
      url: '/api/oauth/authorize',
    })
    const firstAuthorize = await authorizeRequest()
    assert.strictEqual(firstAuthorize.statusCode, 400)
    assert.strictEqual(firstAuthorize.headers['x-ratelimit-limit'], '60')
    assert.strictEqual(firstAuthorize.headers['x-ratelimit-remaining'], '59')
  })

  test('public API routes are rate limited', async () => {
    const clientIp = '203.0.113.60'
    const request = () => injectFrom(clientIp, {
      method: 'GET',
      url: '/api/public/check-handle/a',
    })

    for (let attempt = 1; attempt <= 60; attempt++) {
      const response = await request()
      assert.strictEqual(response.statusCode, 400, `attempt ${attempt}`)
      assert.strictEqual(response.headers['x-ratelimit-limit'], '60')
      assert.strictEqual(response.headers['x-ratelimit-remaining'], String(60 - attempt))
    }

    const limited = await request()
    assert.strictEqual(limited.statusCode, 429)
    assert.strictEqual(limited.headers['x-ratelimit-remaining'], '0')
  })
})
