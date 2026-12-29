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
  app = await buildApp()
})

after(async () => {
  await app?.close()
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

describe('avatar renderer', () => {
  test('renders a deterministic SVG with long-lived caching and an ETag', async () => {
    const url = '/api/avatars/thumbs/abc123.svg?flip=false&rotate=0&scale=100'
    const first = await app.inject({
      method: 'GET',
      url,
    })
    assert.strictEqual(first.statusCode, 200)
    assert.match(first.headers['content-type'], /^image\/svg\+xml/)
    assert.match(first.headers['cache-control'], /public, max-age=/)
    assert.strictEqual(first.headers['cross-origin-resource-policy'], 'cross-origin')
    assert.ok(first.headers.etag)
    assert.match(first.body, /^<svg\b/)

    const second = await app.inject({
      method: 'GET',
      url,
    })
    assert.strictEqual(second.statusCode, 200)
    assert.strictEqual(second.body, first.body)
    assert.strictEqual(second.headers.etag, first.headers.etag)

    const cached = await app.inject({
      method: 'GET',
      url,
      headers: { 'if-none-match': first.headers.etag },
    })
    assert.strictEqual(cached.statusCode, 304)
    assert.strictEqual(cached.body, '')
  })

  test('reflects avatar options in the generated SVG', async () => {
    const base = await app.inject({
      method: 'GET',
      url: '/api/avatars/thumbs/options-seed.svg?flip=false&rotate=0&scale=100',
    })
    const rotated = await app.inject({
      method: 'GET',
      url: '/api/avatars/thumbs/options-seed.svg?flip=true&rotate=90&scale=120',
    })
    assert.strictEqual(base.statusCode, 200)
    assert.strictEqual(rotated.statusCode, 200)
    assert.notStrictEqual(rotated.body, base.body)
  })

  test('supports legacy styles saved on older profiles', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/avatars/notionists/legacy-seed.svg',
    })
    assert.strictEqual(response.statusCode, 200)
    assert.match(response.body, /^<svg\b/)
  })

  test('escapes the seed and rejects unknown styles', async () => {
    const seed = encodeURIComponent('"><svg onload=alert(1)>')
    const escaped = await app.inject({
      method: 'GET',
      url: `/api/avatars/initials/${seed}.svg`,
    })
    assert.strictEqual(escaped.statusCode, 200)
    assert.strictEqual(escaped.body.includes('onload=alert(1)'), false)

    const unknown = await app.inject({
      method: 'GET',
      url: '/api/avatars/not-a-real-style/seed.svg',
    })
    assert.strictEqual(unknown.statusCode, 404)
    assert.strictEqual(unknown.json().error, 'NOT_FOUND')
  })
})
