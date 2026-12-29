process.env.DATABASE_URL ??= 'postgresql://listify:listify@127.0.0.1:1/listify_test'

import {
  after, before, describe, test
} from 'node:test'
import assert from 'node:assert'
import { buildApp } from '../app.js'

let app
const savedEnv = {}

function setEnv(key, value) {
  if (!(key in savedEnv)) savedEnv[key] = process.env[key]
  if (value === undefined) delete process.env[key]
  else process.env[key] = value
}

before(async () => {
  setEnv('NODE_ENV', 'production')
  setEnv('SWAGGER_ENABLED', 'false')
  setEnv('ALTCHA_HMAC_SECRET', undefined)
  setEnv('API_PUBLIC_URL', 'https://api.example.com')
  setEnv('FRONTEND_URL', 'https://listify.example.com')
  setEnv('GOOGLE_OAUTH_REDIRECT_URI', 'https://api.example.com/api/auth/google/callback')
  app = await buildApp()
})

after(async () => {
  await app?.close()
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

describe('Google OAuth callback behind the same-origin proxy', () => {
  test('direct API callback bounces through the frontend when the state cookie is absent', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/auth/google/callback?state=abc&code=xyz&scope=email',
      headers: { host: 'api.example.com' },
    })

    assert.strictEqual(response.statusCode, 302)
    assert.strictEqual(
      response.headers.location,
      'https://listify.example.com/api/auth/google/callback?state=abc&code=xyz&scope=email'
    )
  })

  test('proxied callback does not bounce again when the cookie is still missing', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/auth/google/callback?state=abc&code=xyz',
      headers: {
        host: 'listify.example.com',
        'x-forwarded-host': 'listify.example.com',
      },
    })

    assert.strictEqual(response.statusCode, 302)
    assert.strictEqual(
      response.headers.location,
      'https://listify.example.com/cabinet/#/login?oauthError=INVALID_OAUTH_STATE'
    )
  })

  test('proxied callback validates the state cookie on the frontend host', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/auth/google/callback?state=abc&code=xyz',
      headers: {
        host: 'listify.example.com',
        'x-forwarded-host': 'listify.example.com',
      },
      cookies: { listify_oauth_state: 'different' },
    })

    assert.strictEqual(response.statusCode, 302)
    assert.strictEqual(
      response.headers.location,
      'https://listify.example.com/cabinet/#/login?oauthError=INVALID_OAUTH_STATE'
    )
  })
})
