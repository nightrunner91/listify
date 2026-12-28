import {
  after, before, describe, test 
} from 'node:test'
import assert from 'node:assert'
import { buildApp } from '../app.js'
import { signAccessToken } from '../services/auth.service.js'

let app
let token
let previousNodeEnv
let previousSwaggerEnabled
let previousSteamKey
let previousApiPublicUrl

before(async () => {
  previousNodeEnv = process.env.NODE_ENV
  previousSwaggerEnabled = process.env.SWAGGER_ENABLED
  previousSteamKey = process.env.STEAM_API_KEY
  previousApiPublicUrl = process.env.API_PUBLIC_URL
  process.env.NODE_ENV = 'production'
  process.env.SWAGGER_ENABLED = 'false'
  process.env.API_PUBLIC_URL = 'https://api.example.com'
  delete process.env.STEAM_API_KEY
  app = await buildApp()
  token = await signAccessToken('00000000-0000-0000-0000-000000000000')
})

after(async () => {
  await app?.close()
  if (previousNodeEnv === undefined) delete process.env.NODE_ENV
  else process.env.NODE_ENV = previousNodeEnv
  if (previousSwaggerEnabled === undefined) delete process.env.SWAGGER_ENABLED
  else process.env.SWAGGER_ENABLED = previousSwaggerEnabled
  if (previousSteamKey === undefined) delete process.env.STEAM_API_KEY
  else process.env.STEAM_API_KEY = previousSteamKey
  if (previousApiPublicUrl === undefined) delete process.env.API_PUBLIC_URL
  else process.env.API_PUBLIC_URL = previousApiPublicUrl
})

describe('external import routes', () => {
  test('require authentication', async () => {
    const requests = [
      {
        method: 'POST',
        url: '/api/import/steam/preview',
        payload: { profile: 'gaben' } 
      },
      {
        method: 'POST',
        url: '/api/import/letterboxd/preview' 
      },
      {
        method: 'POST',
        url: '/api/import/spotify/preview'
      },
      {
        method: 'POST',
        url: '/api/import/apple-music/preview'
      },
      {
        method: 'POST',
        url: '/api/import/goodreads/preview'
      },
      {
        method: 'POST',
        url: '/api/import/storygraph/preview'
      },
      {
        method: 'POST',
        url: '/api/import/mal/preview'
      },
      {
        method: 'POST',
        url: '/api/import/imdb/preview'
      },
      {
        method: 'POST',
        url: '/api/import/shikimori/preview'
      },
      {
        method: 'POST',
        url: '/api/import/hltb/preview'
      },
      {
        method: 'POST',
        url: '/api/import/mvgl/preview'
      },
      {
        method: 'POST',
        url: '/api/import/myshows/preview',
        payload: { profile: 'demo239' }
      },
      {
        method: 'POST',
        url: '/api/import/external/commit',
        payload: {
          source: 'steam',
          records: [] 
        } 
      },
    ]
    for (const request of requests) {
      const response = await app.inject(request)
      assert.strictEqual(response.statusCode, 401, `${request.method} ${request.url}`)
      assert.strictEqual(response.json().error, 'UNAUTHORIZED')
    }
  })

  test('commit validates payload before touching the database', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/import/external/commit',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        source: 'steam',
        records: [{
          category: 'films',
          title: 'Dune',
          label: 'watched' 
        }],
      },
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'VALIDATION_ERROR')
  })

  test('commit rejects unsupported sources via schema', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/import/external/commit',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        source: 'unknown',
        records: [] 
      },
    })
    assert.strictEqual(response.statusCode, 400)
  })

  test('goodreads preview accepts multipart uploads and rejects invalid CSV files', async () => {
    const boundary = '----listifytestboundary'
    const payload = Buffer.from([
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="goodreads_library_export.csv"',
      'Content-Type: text/csv',
      '',
      'not a goodreads export',
      `--${boundary}--`,
      '',
    ].join('\r\n'))

    const response = await app.inject({
      method: 'POST',
      url: '/api/import/goodreads/preview',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'GOODREADS_INVALID_FILE')
  })

  test('goodreads commit validates category and labels', async () => {
    const wrongCategory = await app.inject({
      method: 'POST',
      url: '/api/import/external/commit',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        source: 'goodreads',
        records: [{
          category: 'films',
          title: 'Dune - Frank Herbert (1965)',
          label: 'read',
        }],
      },
    })
    assert.strictEqual(wrongCategory.statusCode, 400)
    assert.strictEqual(wrongCategory.json().error, 'VALIDATION_ERROR')

    const wrongLabel = await app.inject({
      method: 'POST',
      url: '/api/import/external/commit',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        source: 'goodreads',
        records: [{
          category: 'books',
          title: 'Dune - Frank Herbert (1965)',
          label: 'completed',
        }],
      },
    })
    assert.strictEqual(wrongLabel.statusCode, 400)
    assert.strictEqual(wrongLabel.json().error, 'VALIDATION_ERROR')
  })

  test('storygraph preview accepts multipart uploads and rejects invalid CSV files', async () => {
    const boundary = '----listifytestboundary'
    const payload = Buffer.from([
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="storygraph-export.csv"',
      'Content-Type: text/csv',
      '',
      'not a storygraph export',
      `--${boundary}--`,
      '',
    ].join('\r\n'))

    const response = await app.inject({
      method: 'POST',
      url: '/api/import/storygraph/preview',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'STORYGRAPH_INVALID_FILE')
  })

  test('storygraph commit validates category and labels', async () => {
    const wrongCategory = await app.inject({
      method: 'POST',
      url: '/api/import/external/commit',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        source: 'storygraph',
        records: [{
          category: 'films',
          title: 'Dune - Frank Herbert',
          label: 'read',
        }],
      },
    })
    assert.strictEqual(wrongCategory.statusCode, 400)
    assert.strictEqual(wrongCategory.json().error, 'VALIDATION_ERROR')

    const wrongLabel = await app.inject({
      method: 'POST',
      url: '/api/import/external/commit',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        source: 'storygraph',
        records: [{
          category: 'books',
          title: 'Dune - Frank Herbert',
          label: 'completed',
        }],
      },
    })
    assert.strictEqual(wrongLabel.statusCode, 400)
    assert.strictEqual(wrongLabel.json().error, 'VALIDATION_ERROR')
  })

  test('letterboxd preview accepts multipart uploads and rejects broken ZIP files', async () => {
    const boundary = '----listifytestboundary'
    const payload = Buffer.from([
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="export.zip"',
      'Content-Type: application/zip',
      '',
      'not a zip file',
      `--${boundary}--`,
      '',
    ].join('\r\n'))

    const response = await app.inject({
      method: 'POST',
      url: '/api/import/letterboxd/preview',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'LETTERBOXD_INVALID_ZIP')
  })

  test('spotify preview accepts multipart uploads and rejects broken ZIP files', async () => {
    const boundary = '----listifytestboundary'
    const payload = Buffer.from([
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="Spotify Account Data.zip"',
      'Content-Type: application/zip',
      '',
      'not a zip file',
      `--${boundary}--`,
      '',
    ].join('\r\n'))

    const response = await app.inject({
      method: 'POST',
      url: '/api/import/spotify/preview',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'SPOTIFY_INVALID_ZIP')
  })

  test('music commit validates category and labels for Spotify and Apple Music', async () => {
    const wrongCategory = await app.inject({
      method: 'POST',
      url: '/api/import/external/commit',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        source: 'spotify',
        records: [{
          category: 'films',
          title: 'One More Time - Daft Punk',
          label: 'on_repeat',
        }],
      },
    })
    assert.strictEqual(wrongCategory.statusCode, 400)
    assert.strictEqual(wrongCategory.json().error, 'VALIDATION_ERROR')

    const wrongLabel = await app.inject({
      method: 'POST',
      url: '/api/import/external/commit',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        source: 'apple_music',
        records: [{
          category: 'music',
          title: 'One More Time - Daft Punk (2001)',
          label: 'watched',
        }],
      },
    })
    assert.strictEqual(wrongLabel.statusCode, 400)
    assert.strictEqual(wrongLabel.json().error, 'VALIDATION_ERROR')
  })

  test('apple music preview accepts multipart uploads and rejects invalid XML', async () => {
    const boundary = '----listifytestboundary'
    const payload = Buffer.from([
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="Music Library.xml"',
      'Content-Type: application/xml',
      '',
      'not an apple music library',
      `--${boundary}--`,
      '',
    ].join('\r\n'))

    const response = await app.inject({
      method: 'POST',
      url: '/api/import/apple-music/preview',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'APPLE_MUSIC_INVALID_XML')
  })

  test('mal preview accepts multipart uploads and rejects invalid files', async () => {
    const boundary = '----listifytestboundary'
    const payload = Buffer.from([
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="animelist.xml"',
      'Content-Type: application/xml',
      '',
      'not a mal export',
      `--${boundary}--`,
      '',
    ].join('\r\n'))

    const response = await app.inject({
      method: 'POST',
      url: '/api/import/mal/preview',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'MAL_INVALID_FILE')
  })

  test('imdb preview accepts multipart uploads and rejects invalid CSV files', async () => {
    const boundary = '----listifytestboundary'
    const payload = Buffer.from([
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="ratings.csv"',
      'Content-Type: text/csv',
      '',
      'not an imdb export',
      `--${boundary}--`,
      '',
    ].join('\r\n'))

    const response = await app.inject({
      method: 'POST',
      url: '/api/import/imdb/preview',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'IMDB_INVALID_FILE')
  })

  test('shikimori preview accepts multipart uploads and rejects invalid files', async () => {
    const boundary = '----listifytestboundary'
    const payload = Buffer.from([
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="export.json"',
      'Content-Type: application/json',
      '',
      'not a shikimori export',
      `--${boundary}--`,
      '',
    ].join('\r\n'))

    const response = await app.inject({
      method: 'POST',
      url: '/api/import/shikimori/preview',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'SHIKIMORI_INVALID_FILE')
  })

  test('hltb preview accepts multipart uploads and rejects invalid CSV files', async () => {
    const boundary = '----listifytestboundary'
    const payload = Buffer.from([
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="HLTB_Games_2026-12-24.csv"',
      'Content-Type: text/csv',
      '',
      'not a hltb export',
      `--${boundary}--`,
      '',
    ].join('\r\n'))

    const response = await app.inject({
      method: 'POST',
      url: '/api/import/hltb/preview',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'HLTB_INVALID_FILE')
  })

  test('mvgl preview accepts multipart uploads and rejects invalid files', async () => {
    const boundary = '----listifytestboundary'
    const payload = Buffer.from([
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="MVGL_games.csv"',
      'Content-Type: text/csv',
      '',
      'not an mvgl export',
      `--${boundary}--`,
      '',
    ].join('\r\n'))

    const response = await app.inject({
      method: 'POST',
      url: '/api/import/mvgl/preview',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'MVGL_INVALID_FILE')
  })

  test('myshows preview validates the profile before calling the upstream API', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/import/myshows/preview',
      headers: { authorization: `Bearer ${token}` },
      payload: { profile: 'not a login!' },
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'MYSHOWS_PROFILE_INVALID')
  })

  test('myshows commit validates labels against the record category', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/import/external/commit',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        source: 'myshows',
        records: [{
          category: 'tvshows',
          title: 'Show',
          label: 'watched' 
        }],
      },
    })
    assert.strictEqual(response.statusCode, 400)
    assert.strictEqual(response.json().error, 'VALIDATION_ERROR')
  })

  test('steam preview reports STEAM_NOT_CONFIGURED and is rate-limited', async () => {
    const send = () => app.inject({
      method: 'POST',
      url: '/api/import/steam/preview',
      headers: { authorization: `Bearer ${token}` },
      payload: { profile: 'gaben' },
    })

    const first = await send()
    assert.strictEqual(first.statusCode, 503)
    assert.strictEqual(first.json().error, 'STEAM_NOT_CONFIGURED')

    let last
    for (let i = 0; i < 10; i++) last = await send()
    assert.strictEqual(last.statusCode, 429)
  })
})
