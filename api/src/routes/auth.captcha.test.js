process.env.DATABASE_URL ??= 'postgresql://listify:listify@127.0.0.1:1/listify_test'

import {
  after, before, describe, test
} from 'node:test'
import assert from 'node:assert'
import {
  createChallenge, solveChallenge
} from 'altcha-lib'
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2'

const { buildApp } = await import('../app.js')

const TEST_SECRET = 'test-altcha-secret-0123456789abcdef0123456789abcdef'

let app
let previousSecret
let previousNodeEnv
let previousSwaggerEnabled
let previousApiPublicUrl

function solvePayload(challenge) {
  return solveChallenge({ challenge, deriveKey }).then(solution => {
    assert.ok(solution, 'challenge should be solved')
    return Buffer.from(JSON.stringify({ challenge, solution })).toString('base64')
  })
}

before(async () => {
  previousSecret = process.env.ALTCHA_HMAC_SECRET
  previousNodeEnv = process.env.NODE_ENV
  previousSwaggerEnabled = process.env.SWAGGER_ENABLED
  previousApiPublicUrl = process.env.API_PUBLIC_URL
  process.env.ALTCHA_HMAC_SECRET = TEST_SECRET
  process.env.NODE_ENV = 'production'
  process.env.SWAGGER_ENABLED = 'false'
  process.env.API_PUBLIC_URL = 'https://api.example.com'
  app = await buildApp()
})

after(async () => {
  await app?.close()
  if (previousSecret === undefined) delete process.env.ALTCHA_HMAC_SECRET
  else process.env.ALTCHA_HMAC_SECRET = previousSecret
  if (previousNodeEnv === undefined) delete process.env.NODE_ENV
  else process.env.NODE_ENV = previousNodeEnv
  if (previousSwaggerEnabled === undefined) delete process.env.SWAGGER_ENABLED
  else process.env.SWAGGER_ENABLED = previousSwaggerEnabled
  if (previousApiPublicUrl === undefined) delete process.env.API_PUBLIC_URL
  else process.env.API_PUBLIC_URL = previousApiPublicUrl
})

describe('registration captcha', () => {
  test('providers reports the configured captcha', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/auth/providers' })
    assert.strictEqual(response.statusCode, 200)
    assert.strictEqual(response.json().captcha, true)
  })

  test('challenge endpoint returns a signed challenge', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/auth/captcha/challenge' })
    assert.strictEqual(response.statusCode, 200)
    assert.strictEqual(response.headers['cache-control'], 'no-store')
    const body = response.json()
    assert.strictEqual(body.parameters.algorithm, 'PBKDF2/SHA-256')
    assert.strictEqual(body.parameters.cost, 10_000)
    assert.ok(body.signature)
    assert.ok(body.parameters.expiresAt > Math.floor(Date.now() / 1000))

    const challenge = createChallenge({
      algorithm: body.parameters.algorithm,
      cost: body.parameters.cost,
      deriveKey,
      hmacSignatureSecret: TEST_SECRET,
    })
    assert.ok(await challenge)
  })

  test('rejects registration without a captcha payload', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email: 'no-captcha@example.com',
        password: 'password123',
      },
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'CAPTCHA_REQUIRED')
  })

  test('rejects an invalid captcha payload', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email: 'bad-captcha@example.com',
        password: 'password123',
        altcha: 'not-a-valid-payload',
      },
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'CAPTCHA_INVALID')
  })

  test('rejects a filled honeypot before touching the database', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email: 'bot@example.com',
        password: 'password123',
        website: 'https://spam.example',
      },
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'REGISTRATION_REJECTED')
  })

  test('accepts a valid captcha once and rejects its replay', async () => {
    const challengeResponse = await app.inject({ method: 'GET', url: '/api/auth/captcha/challenge' })
    const challenge = challengeResponse.json()
    const altcha = await solvePayload(challenge)

    // Honeypot keeps the request from reaching createUser while still exercising
    // the full middleware verification and replay-protection store.
    const first = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email: 'replay@example.com',
        password: 'password123',
        altcha,
        website: 'https://spam.example',
      },
    })
    assert.strictEqual(first.statusCode, 400)
    assert.strictEqual(first.json().error, 'REGISTRATION_REJECTED')

    const replay = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email: 'replay@example.com',
        password: 'password123',
        altcha,
      },
    })
    assert.strictEqual(replay.statusCode, 400)
    assert.strictEqual(replay.json().error, 'CAPTCHA_INVALID')
  })

  test('captcha is disabled without a secret', async () => {
    delete process.env.ALTCHA_HMAC_SECRET
    const disabledApp = await buildApp()
    try {
      const providers = await disabledApp.inject({ method: 'GET', url: '/api/auth/providers' })
      assert.strictEqual(providers.json().captcha, false)

      const challenge = await disabledApp.inject({ method: 'GET', url: '/api/auth/captcha/challenge' })
      assert.strictEqual(challenge.statusCode, 404)
      assert.strictEqual(challenge.json().error, 'CAPTCHA_NOT_CONFIGURED')
    } finally {
      await disabledApp.close()
      process.env.ALTCHA_HMAC_SECRET = TEST_SECRET
    }
  })
})
