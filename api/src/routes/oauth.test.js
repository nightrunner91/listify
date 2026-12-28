import {
  after,
  before,
  describe,
  test,
} from 'node:test'
import assert from 'node:assert'
import {
  createHash, randomBytes 
} from 'node:crypto'
import {
  eq, inArray 
} from 'drizzle-orm'
import { buildApp } from '../app.js'
import { db } from '../db/index.js'
import {
  oauthAuthorizationRequests,
  oauthClients,
  users,
} from '../db/schema.js'
import { signAccessToken } from '../services/auth.service.js'

const API_URL = 'https://api.test'
const FRONTEND_URL = 'https://app.test'
const RESOURCE = `${API_URL}/mcp`
const REDIRECT_URI = 'https://claude.ai/callback'

let app
let baseUrl
let userId
let userToken

const createdClientIds = []
const savedEnv = {}

function setEnv(key, value) {
  if (!(key in savedEnv)) savedEnv[key] = process.env[key]
  process.env[key] = value
}

function makePkce() {
  const verifier = randomBytes(48).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  return {
    verifier,
    challenge 
  }
}

async function registerClient(name = 'Test Client', redirectUris = [REDIRECT_URI]) {
  const response = await app.inject({
    method: 'POST',
    url: '/api/oauth/register',
    payload: {
      client_name: name,
      redirect_uris: redirectUris,
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      application_type: 'web',
    },
  })
  assert.strictEqual(response.statusCode, 201, response.body)
  const body = response.json()
  createdClientIds.push(body.client_id)
  return body
}

async function authorize({
  clientId,
  redirectUri = REDIRECT_URI,
  scope = 'read write',
  state = 'state-1',
  resource = RESOURCE,
  challenge,
  method = 'S256',
} = {}) {
  const {
    verifier, challenge: generatedChallenge 
  } = makePkce()
  const codeChallenge = challenge ?? generatedChallenge
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    code_challenge: codeChallenge,
    code_challenge_method: method,
    state,
  })
  if (scope !== undefined && scope !== null) params.set('scope', scope)
  if (resource !== undefined && resource !== null) params.set('resource', resource)

  const response = await app.inject({
    method: 'GET',
    url: `/api/oauth/authorize?${params.toString()}`,
  })
  const location = response.headers.location
  let requestId = null
  if (response.statusCode === 302 && location?.startsWith(`${FRONTEND_URL}/#/oauth/consent`)) {
    const consentUrl = new URL(location.replace('/#/', '/'))
    requestId = consentUrl.searchParams.get('request_id')
  }
  return {
    response,
    location,
    requestId,
    verifier 
  }
}

async function approve(requestId, decision = 'approve') {
  return app.inject({
    method: 'POST',
    url: `/api/oauth/consent/${requestId}`,
    headers: { authorization: `Bearer ${userToken}` },
    payload: { decision },
  })
}

async function tokenRequest(payload) {
  return app.inject({
    method: 'POST',
    url: '/api/oauth/token',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      origin: 'https://claude.ai',
    },
    payload: new URLSearchParams(payload).toString(),
  })
}

async function issueTokenFlow({
  clientId,
  redirectUri = REDIRECT_URI,
  scope = 'read write',
  state = 'state-1',
} = {}) {
  const {
    requestId, verifier 
  } = await authorize({
    clientId,
    redirectUri,
    scope,
    state 
  })
  assert.ok(requestId)
  const consent = await approve(requestId)
  assert.strictEqual(consent.statusCode, 200, consent.body)
  const redirectUrl = new URL(consent.json().redirectUrl)
  const code = redirectUrl.searchParams.get('code')
  const tokenResponse = await tokenRequest({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    client_id: clientId,
    code_verifier: verifier,
    resource: RESOURCE,
  })
  assert.strictEqual(tokenResponse.statusCode, 200, tokenResponse.body)
  return {
    tokens: tokenResponse.json(),
    code,
    redirectUrl,
    verifier,
    requestId,
  }
}

function parseMcpText(text) {
  const trimmed = text.trim()
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return JSON.parse(trimmed)
  const dataLine = trimmed.split('\n').find(line => line.startsWith('data: '))
  if (dataLine) return JSON.parse(dataLine.slice(6))
  return null
}

async function mcpRequest(token, message, headers = {}) {
  const response = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: JSON.stringify(message),
  })
  const text = await response.text()
  return {
    status: response.status,
    headers: response.headers,
    text,
    parsed: text ? (() => { try { return parseMcpText(text) } catch { return null } })() : null,
  }
}

async function mcpCallTool(token, id, name, args) {
  const result = await mcpRequest(token, {
    jsonrpc: '2.0',
    id,
    method: 'tools/call',
    params: {
      name,
      arguments: args 
    },
  })
  return result
}

function toolsCallPayload(result) {
  const content = result.parsed?.result?.content
  if (!Array.isArray(content) || content.length === 0) return null
  return content[0].text
}

before(async () => {
  setEnv('NODE_ENV', 'production')
  setEnv('SWAGGER_ENABLED', 'false')
  setEnv('API_PUBLIC_URL', API_URL)
  setEnv('FRONTEND_URL', FRONTEND_URL)
  setEnv('MCP_ALLOWED_ORIGINS', '*')
  setEnv('FRONTEND_ORIGINS', FRONTEND_URL)

  app = await buildApp()
  await app.listen({
    port: 0,
    host: '127.0.0.1' 
  })
  const address = app.server.address()
  baseUrl = `http://127.0.0.1:${address.port}`

  const [user] = await db
    .insert(users)
    .values({
      email: `oauth-route-test-${Date.now()}@example.com`,
      password: null,
      username: 'OAuth Test' 
    })
    .returning()
  userId = user.id
  userToken = await signAccessToken(userId)
})

after(async () => {
  app?.server?.closeAllConnections?.()
  await app?.close()
  if (createdClientIds.length) {
    await db
      .delete(oauthAuthorizationRequests)
      .where(inArray(oauthAuthorizationRequests.clientId, createdClientIds))
    await db
      .delete(oauthClients)
      .where(inArray(oauthClients.clientId, createdClientIds))
  }
  if (userId) {
    await db.delete(users).where(eq(users.id, userId))
  }
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

describe('OAuth discovery and CORS', () => {
  test('publishes protected resource and authorization server metadata', async () => {
    for (const path of [
      '/.well-known/oauth-protected-resource',
      '/.well-known/oauth-protected-resource/mcp',
    ]) {
      const response = await app.inject({
        method: 'GET',
        url: path,
        headers: { origin: 'https://claude.ai' },
      })
      assert.strictEqual(response.statusCode, 200)
      const body = response.json()
      assert.strictEqual(body.resource, RESOURCE)
      assert.deepStrictEqual(body.authorization_servers, [API_URL])
      assert.deepStrictEqual(body.scopes_supported, ['read', 'write'])
      assert.deepStrictEqual(body.bearer_methods_supported, ['header'])
      assert.strictEqual(response.headers['access-control-allow-origin'], '*')
      assert.ok(response.headers['access-control-expose-headers'].includes('WWW-Authenticate'))
      assert.strictEqual(response.headers['access-control-allow-credentials'], undefined)
    }

    const metadata = await app.inject({
      method: 'GET',
      url: '/.well-known/oauth-authorization-server',
      headers: { origin: 'https://claude.ai' },
    })
    assert.strictEqual(metadata.statusCode, 200)
    const body = metadata.json()
    assert.strictEqual(body.issuer, API_URL)
    assert.strictEqual(body.authorization_endpoint, `${API_URL}/api/oauth/authorize`)
    assert.strictEqual(body.token_endpoint, `${API_URL}/api/oauth/token`)
    assert.strictEqual(body.registration_endpoint, `${API_URL}/api/oauth/register`)
    assert.strictEqual(body.revocation_endpoint, `${API_URL}/api/oauth/revoke`)
    assert.deepStrictEqual(body.response_types_supported, ['code'])
    assert.deepStrictEqual(body.grant_types_supported, ['authorization_code', 'refresh_token'])
    assert.deepStrictEqual(body.code_challenge_methods_supported, ['S256'])
    assert.deepStrictEqual(body.token_endpoint_auth_methods_supported, ['none'])
    assert.strictEqual(body.client_id_metadata_document_supported, true)
    assert.strictEqual(body.authorization_response_iss_parameter_supported, true)
  })

  test('answers /mcp preflight without credentials', async () => {
    const response = await app.inject({
      method: 'OPTIONS',
      url: '/mcp',
      headers: {
        origin: 'https://claude.ai',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'authorization, content-type, mcp-protocol-version',
      },
    })
    assert.strictEqual(response.statusCode, 204)
    assert.strictEqual(response.headers['access-control-allow-origin'], '*')
    assert.strictEqual(response.headers['access-control-allow-credentials'], undefined)
    assert.strictEqual(response.headers['access-control-max-age'], '600')
    assert.ok(response.headers['access-control-allow-methods'].includes('POST'))
    assert.ok(response.headers['access-control-allow-headers'].includes('Authorization'))
    assert.ok(response.headers['access-control-allow-headers'].includes('MCP-Protocol-Version'))
  })
})

describe('OAuth client registration', () => {
  test('dynamic client registration validates metadata', async () => {
    const client = await registerClient('Smoke Agent')
    assert.match(client.client_id, /^lfy_client_/)
    assert.deepStrictEqual(client.redirect_uris, [REDIRECT_URI])
    assert.strictEqual(client.token_endpoint_auth_method, 'none')

    const confidential = await app.inject({
      method: 'POST',
      url: '/api/oauth/register',
      payload: {
        client_name: 'Secret Client',
        redirect_uris: [REDIRECT_URI],
        token_endpoint_auth_method: 'client_secret_basic',
      },
    })
    assert.strictEqual(confidential.statusCode, 400)
    assert.strictEqual(confidential.json().error, 'invalid_client_metadata')

    const badRedirect = await app.inject({
      method: 'POST',
      url: '/api/oauth/register',
      payload: {
        client_name: 'Bad Redirect',
        redirect_uris: ['javascript:alert(1)'],
      },
    })
    assert.strictEqual(badRedirect.statusCode, 400)
    assert.strictEqual(badRedirect.json().error, 'invalid_client_metadata')
  })
})

describe('OAuth authorize and consent validation', () => {
  test('rejects unknown clients and invalid redirect URIs, allows loopback ports', async () => {
    const unknown = await authorize({ clientId: 'lfy_client_does_not_exist' })
    assert.strictEqual(unknown.response.statusCode, 400)
    assert.strictEqual(unknown.response.json().error, 'invalid_client')

    const client = await registerClient('Test Client', [
      REDIRECT_URI,
      'http://127.0.0.1/callback',
    ])
    const wrongRedirect = await authorize({
      clientId: client.client_id,
      redirectUri: 'https://evil.example/callback',
    })
    assert.strictEqual(wrongRedirect.response.statusCode, 400)
    assert.strictEqual(wrongRedirect.response.headers.location, undefined)

    const jsRedirect = await authorize({
      clientId: client.client_id,
      redirectUri: 'javascript:alert(1)',
    })
    assert.strictEqual(jsRedirect.response.statusCode, 400)

    const loopback = await authorize({
      clientId: client.client_id,
      redirectUri: 'http://127.0.0.1:37041/callback',
    })
    assert.strictEqual(loopback.response.statusCode, 302)
    assert.ok(loopback.location.startsWith(`${FRONTEND_URL}/#/oauth/consent?request_id=`))

    const wrongPath = await authorize({
      clientId: client.client_id,
      redirectUri: 'http://127.0.0.1:37041/other',
    })
    assert.strictEqual(wrongPath.response.statusCode, 400)

    const wrongHost = await authorize({
      clientId: client.client_id,
      redirectUri: 'http://localhost:37041/callback',
    })
    assert.strictEqual(wrongHost.response.statusCode, 400)
  })

  test('redirects errors back to a valid redirect URI', async () => {
    const client = await registerClient()

    const badScope = await authorize({
      clientId: client.client_id,
      scope: 'write' 
    })
    assert.strictEqual(badScope.response.statusCode, 302)
    const badScopeUrl = new URL(badScope.location)
    assert.strictEqual(badScopeUrl.searchParams.get('error'), 'invalid_scope')
    assert.strictEqual(badScopeUrl.searchParams.get('state'), 'state-1')
    assert.strictEqual(badScopeUrl.searchParams.get('iss'), API_URL)

    const plainPkce = await authorize({
      clientId: client.client_id,
      method: 'plain' 
    })
    assert.strictEqual(plainPkce.response.statusCode, 302)
    assert.strictEqual(new URL(plainPkce.location).searchParams.get('error'), 'invalid_request')

    const badResource = await authorize({
      clientId: client.client_id,
      resource: 'https://other.example/mcp',
    })
    assert.strictEqual(badResource.response.statusCode, 302)
    assert.strictEqual(new URL(badResource.location).searchParams.get('error'), 'invalid_target')

    const valid = await authorize({
      clientId: client.client_id,
      state: 'ok-state' 
    })
    assert.strictEqual(valid.response.statusCode, 302)
    assert.ok(valid.location.startsWith(`${FRONTEND_URL}/#/oauth/consent?request_id=`))
    assert.ok(valid.requestId)
  })

  test('consent GET/POST lifecycle and error codes', async () => {
    const client = await registerClient('Consent Client')
    const { requestId } = await authorize({
      clientId: client.client_id,
      state: 'consent-state',
      scope: 'read',
    })

    const noAuth = await app.inject({
      method: 'GET',
      url: `/api/oauth/consent/${requestId}`,
    })
    assert.strictEqual(noAuth.statusCode, 401)

    const unknown = await app.inject({
      method: 'GET',
      url: '/api/oauth/consent/unknown-request-id',
      headers: { authorization: `Bearer ${userToken}` },
    })
    assert.strictEqual(unknown.statusCode, 404)
    assert.strictEqual(unknown.json().error, 'CONSENT_NOT_FOUND')

    const details = await app.inject({
      method: 'GET',
      url: `/api/oauth/consent/${requestId}`,
      headers: {
        authorization: `Bearer ${userToken}`,
        origin: FRONTEND_URL,
      },
    })
    assert.strictEqual(details.statusCode, 200)
    assert.strictEqual(details.headers['access-control-allow-origin'], FRONTEND_URL)
    assert.strictEqual(details.headers['access-control-allow-credentials'], 'true')
    const body = details.json()
    assert.strictEqual(body.clientName, 'Consent Client')
    assert.deepStrictEqual(body.scopes, ['read'])
    assert.strictEqual(body.redirectUri, 'claude.ai')
    assert.strictEqual(body.resource, RESOURCE)
    assert.ok(body.expiresAt)

    const deny = await approve(requestId, 'deny')
    assert.strictEqual(deny.statusCode, 200)
    const denyUrl = new URL(deny.json().redirectUrl)
    assert.strictEqual(denyUrl.searchParams.get('error'), 'access_denied')
    assert.strictEqual(denyUrl.searchParams.get('state'), 'consent-state')
    assert.strictEqual(denyUrl.searchParams.get('iss'), API_URL)

    const again = await approve(requestId, 'approve')
    assert.strictEqual(again.statusCode, 409)
    assert.strictEqual(again.json().error, 'CONSENT_ALREADY_PROCESSED')

    const expired = await authorize({ clientId: client.client_id })
    await db
      .update(oauthAuthorizationRequests)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(oauthAuthorizationRequests.requestId, expired.requestId))
    const expiredGet = await app.inject({
      method: 'GET',
      url: `/api/oauth/consent/${expired.requestId}`,
      headers: { authorization: `Bearer ${userToken}` },
    })
    assert.strictEqual(expiredGet.statusCode, 410)
    assert.strictEqual(expiredGet.json().error, 'CONSENT_EXPIRED')
    const expiredPost = await approve(expired.requestId)
    assert.strictEqual(expiredPost.statusCode, 410)
  })
})

describe('OAuth token flow and MCP endpoint', () => {
  let client
  let tokens
  let grantId
  let recordId
  let readOnlyToken

  test('authorization code + PKCE + token exchange', async () => {
    client = await registerClient('MCP Client')
    const flow = await issueTokenFlow({
      clientId: client.client_id,
      scope: 'read write',
      state: 'flow-state',
    })
    assert.strictEqual(flow.redirectUrl.searchParams.get('state'), 'flow-state')
    assert.strictEqual(flow.redirectUrl.searchParams.get('iss'), API_URL)
    tokens = flow.tokens
    assert.ok(tokens.access_token.startsWith('lfy_oat_'))
    assert.ok(tokens.refresh_token.startsWith('lfy_rt_'))
    assert.strictEqual(tokens.token_type, 'Bearer')
    assert.strictEqual(tokens.expires_in, 3600)
    assert.strictEqual(tokens.scope, 'read write')

    const replay = await tokenRequest({
      grant_type: 'authorization_code',
      code: flow.code,
      redirect_uri: REDIRECT_URI,
      client_id: client.client_id,
      code_verifier: flow.verifier,
      resource: RESOURCE,
    })
    assert.strictEqual(replay.statusCode, 400)
    assert.strictEqual(replay.json().error, 'invalid_grant')

    // Wrong verifier on a fresh code is rejected.
    const second = await authorize({ clientId: client.client_id })
    const secondConsent = await approve(second.requestId)
    const secondCode = new URL(secondConsent.json().redirectUrl).searchParams.get('code')
    const wrongVerifier = await tokenRequest({
      grant_type: 'authorization_code',
      code: secondCode,
      redirect_uri: REDIRECT_URI,
      client_id: client.client_id,
      code_verifier: 'wrong-verifier-value-that-is-long-enough-1234567890',
      resource: RESOURCE,
    })
    assert.strictEqual(wrongVerifier.statusCode, 400)
    assert.strictEqual(wrongVerifier.json().error, 'invalid_grant')
    const wrongResource = await tokenRequest({
      grant_type: 'authorization_code',
      code: secondCode,
      redirect_uri: REDIRECT_URI,
      client_id: client.client_id,
      code_verifier: second.verifier,
      resource: 'https://other.example/mcp',
    })
    assert.strictEqual(wrongResource.statusCode, 400)
    assert.strictEqual(wrongResource.json().error, 'invalid_target')
  })

  test('MCP requires a bearer token with CORS and WWW-Authenticate', async () => {
    const unauthorized = await mcpRequest(null, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/list',
      params: {},
    }, { origin: 'https://claude.ai' })
    assert.strictEqual(unauthorized.status, 401)
    assert.match(unauthorized.headers.get('www-authenticate'), /resource_metadata="https:\/\/api\.test\/\.well-known\/oauth-protected-resource"/)
    assert.match(unauthorized.headers.get('www-authenticate'), /scope="read write"/)
    assert.strictEqual(unauthorized.headers.get('access-control-allow-origin'), '*')
    assert.match(unauthorized.headers.get('access-control-expose-headers'), /WWW-Authenticate/)
  })

  test('MCP initialize, tools/list and read/write tool calls', async () => {
    const initialize = await mcpRequest(tokens.access_token, {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: {
          name: 'test',
          version: '1.0.0' 
        },
      },
    })
    assert.strictEqual(initialize.status, 200)
    assert.ok(initialize.parsed?.result?.serverInfo?.name === 'listify')

    const listTools = await mcpRequest(tokens.access_token, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/list',
      params: {},
    })
    assert.strictEqual(listTools.status, 200)
    const names = listTools.parsed.result.tools.map(tool => tool.name).sort()
    assert.deepStrictEqual(names, [
      'create_record',
      'delete_record',
      'get_collection_stats',
      'get_record',
      'list_records',
      'search_external',
      'search_records',
      'update_record',
    ])

    const created = await mcpCallTool(tokens.access_token, 3, 'create_record', {
      category: 'games',
      title: 'MCP Test Game',
      label: 'playing_now',
      score: 4.5,
      liked: true,
    })
    assert.strictEqual(created.status, 200)
    assert.ok(!created.parsed.result.isError)
    const createdRecord = JSON.parse(toolsCallPayload(created))
    recordId = createdRecord.id
    assert.strictEqual(createdRecord.title, 'MCP Test Game')

    const invalidLabel = await mcpCallTool(tokens.access_token, 4, 'create_record', {
      category: 'games',
      title: 'Bad Label',
      label: 'read_now',
    })
    assert.strictEqual(invalidLabel.status, 200)
    assert.strictEqual(invalidLabel.parsed.result.isError, true)

    const listed = await mcpCallTool(tokens.access_token, 5, 'list_records', {category: 'games',})
    assert.strictEqual(listed.status, 200)
    assert.ok(JSON.parse(toolsCallPayload(listed)).some(record => record.id === recordId))

    const fetched = await mcpCallTool(tokens.access_token, 6, 'get_record', { id: recordId })
    assert.strictEqual(fetched.status, 200)
    assert.strictEqual(JSON.parse(toolsCallPayload(fetched)).title, 'MCP Test Game')

    const searched = await mcpCallTool(tokens.access_token, 7, 'search_records', {query: 'mcp test',})
    assert.strictEqual(searched.status, 200)
    assert.ok(JSON.parse(toolsCallPayload(searched)).some(record => record.id === recordId))

    const stats = await mcpCallTool(tokens.access_token, 8, 'get_collection_stats', {})
    assert.strictEqual(stats.status, 200)
    const parsedStats = JSON.parse(toolsCallPayload(stats))
    assert.ok(parsedStats.total >= 1)
    assert.ok(parsedStats.categories.games.count >= 1)

    const updated = await mcpCallTool(tokens.access_token, 9, 'update_record', {
      id: recordId,
      title: 'MCP Test Game Updated',
      score: 5,
    })
    assert.strictEqual(updated.status, 200)
    assert.strictEqual(JSON.parse(toolsCallPayload(updated)).title, 'MCP Test Game Updated')

    const emptyUpdate = await mcpCallTool(tokens.access_token, 10, 'update_record', {id: recordId,})
    assert.strictEqual(emptyUpdate.status, 200)
    assert.strictEqual(emptyUpdate.parsed.result.isError, true)
    assert.match(toolsCallPayload(emptyUpdate), /No fields to update/)

    const deleted = await mcpCallTool(tokens.access_token, 11, 'delete_record', {id: recordId,})
    assert.strictEqual(deleted.status, 200)
    const deletedRecord = JSON.parse(toolsCallPayload(deleted))
    assert.strictEqual(deletedRecord.id, recordId)
    assert.strictEqual(deletedRecord.title, 'MCP Test Game Updated')
  })

  test('read-only token cannot write and gets a write scope challenge', async () => {
    const clientRead = await registerClient('Read Client')
    const flow = await issueTokenFlow({
      clientId: clientRead.client_id,
      scope: 'read',
      state: 'read-state',
    })
    assert.strictEqual(flow.tokens.scope, 'read')
    readOnlyToken = flow.tokens.access_token

    const listed = await mcpCallTool(readOnlyToken, 1, 'list_records', {})
    assert.strictEqual(listed.status, 200)
    assert.ok(!listed.parsed.result.isError)

    const writeAttempt = await mcpCallTool(readOnlyToken, 2, 'create_record', {
      category: 'games',
      title: 'Should Fail',
      label: 'playing_now',
    })
    assert.strictEqual(writeAttempt.status, 403)
    const challenge = writeAttempt.headers.get('www-authenticate')
    assert.match(challenge, /insufficient_scope/)
    assert.match(challenge, /scope="write"/)
    assert.match(challenge, /resource_metadata=/)
    assert.strictEqual(writeAttempt.headers.get('access-control-allow-origin'), '*')
  })

  test('narrowing scopes on repeat consent revokes previous tokens immediately', async () => {
    const narrowClient = await registerClient('Narrow Client')
    const wide = await issueTokenFlow({
      clientId: narrowClient.client_id,
      scope: 'read write',
    })

    const narrow = await authorize({
      clientId: narrowClient.client_id,
      scope: 'read',
      state: 'narrow-state',
    })
    const consent = await approve(narrow.requestId)
    assert.strictEqual(consent.statusCode, 200)
    const code = new URL(consent.json().redirectUrl).searchParams.get('code')
    const tokenResponse = await tokenRequest({
      grant_type: 'authorization_code',
      code,
      redirect_uri: REDIRECT_URI,
      client_id: narrowClient.client_id,
      code_verifier: narrow.verifier,
      resource: RESOURCE,
    })
    assert.strictEqual(tokenResponse.statusCode, 200)
    const narrowTokens = tokenResponse.json()
    assert.strictEqual(narrowTokens.scope, 'read')

    const oldAccess = await mcpCallTool(wide.tokens.access_token, 1, 'list_records', {})
    assert.strictEqual(oldAccess.status, 401)

    const newWrite = await mcpCallTool(narrowTokens.access_token, 2, 'create_record', {
      category: 'games',
      title: 'Denied',
      label: 'playing_now',
    })
    assert.strictEqual(newWrite.status, 403)
  })

  test('refresh rotates tokens and reuse revokes the grant', async () => {
    const refreshed = await tokenRequest({
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh_token,
      client_id: client.client_id,
    })
    assert.strictEqual(refreshed.statusCode, 200, refreshed.body)
    const rotated = refreshed.json()
    assert.notStrictEqual(rotated.refresh_token, tokens.refresh_token)
    assert.notStrictEqual(rotated.access_token, tokens.access_token)

    const reuse = await tokenRequest({
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh_token,
      client_id: client.client_id,
    })
    assert.strictEqual(reuse.statusCode, 400)
    assert.strictEqual(reuse.json().error, 'invalid_grant')

    const afterReuse = await mcpCallTool(rotated.access_token, 1, 'list_records', {})
    assert.strictEqual(afterReuse.status, 401)
    assert.match(afterReuse.headers.get('www-authenticate'), /resource_metadata=/)
  })

  test('grants list/revoke are JWT-only and revocation blocks MCP immediately', async () => {
    const list = await app.inject({
      method: 'GET',
      url: '/api/oauth/grants',
      headers: { authorization: `Bearer ${userToken}` },
    })
    assert.strictEqual(list.statusCode, 200)
    const grants = list.json()
    const readGrant = grants.find(grant => grant.clientName === 'Read Client')
    assert.ok(readGrant)
    assert.deepStrictEqual(readGrant.scopes, ['read'])
    grantId = readGrant.id

    // An opaque OAuth token is not accepted by JWT-only endpoints.
    const withOauthToken = await app.inject({
      method: 'GET',
      url: '/api/oauth/grants',
      headers: { authorization: `Bearer ${readOnlyToken}` },
    })
    assert.strictEqual(withOauthToken.statusCode, 401)

    // Another user cannot revoke this grant.
    const [otherUser] = await db
      .insert(users)
      .values({
        email: `oauth-other-${Date.now()}@example.com`,
        password: null 
      })
      .returning()
    try {
      const otherToken = await signAccessToken(otherUser.id)
      const foreign = await app.inject({
        method: 'DELETE',
        url: `/api/oauth/grants/${grantId}`,
        headers: { authorization: `Bearer ${otherToken}` },
      })
      assert.strictEqual(foreign.statusCode, 404)
    } finally {
      await db.delete(users).where(eq(users.id, otherUser.id))
    }

    const revoke = await app.inject({
      method: 'DELETE',
      url: `/api/oauth/grants/${grantId}`,
      headers: { authorization: `Bearer ${userToken}` },
    })
    assert.strictEqual(revoke.statusCode, 204)

    const blocked = await mcpCallTool(readOnlyToken, 1, 'list_records', {})
    assert.strictEqual(blocked.status, 401)

    const afterList = await app.inject({
      method: 'GET',
      url: '/api/oauth/grants',
      headers: { authorization: `Bearer ${userToken}` },
    })
    assert.ok(!afterList.json().some(grant => grant.id === grantId))
  })

  test('revoke endpoint always returns 200 and token errors keep CORS/no-store', async () => {
    const missing = await app.inject({
      method: 'POST',
      url: '/api/oauth/revoke',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        origin: 'https://claude.ai',
      },
      payload: new URLSearchParams({ token: 'lfy_rt_not_real' }).toString(),
    })
    assert.strictEqual(missing.statusCode, 200)
    assert.strictEqual(missing.headers['access-control-allow-origin'], '*')
    assert.strictEqual(missing.headers['access-control-allow-credentials'], undefined)

    const badToken = await tokenRequest({
      grant_type: 'authorization_code',
      code: 'nope',
      redirect_uri: REDIRECT_URI,
      client_id: client.client_id,
      code_verifier: 'x'.repeat(50),
    })
    assert.strictEqual(badToken.statusCode, 400)
    assert.strictEqual(badToken.headers['access-control-allow-origin'], '*')
    assert.strictEqual(badToken.headers['cache-control'], 'no-store')
    assert.strictEqual(badToken.headers['pragma'], 'no-cache')
  })

  test('MCP_ALLOWED_ORIGINS allowlist rejects foreign browser origins only', async () => {
    const clientOrigin = await registerClient('Origin Client')
    const flow = await issueTokenFlow({
      clientId: clientOrigin.client_id,
      scope: 'read',
    })

    setEnv('MCP_ALLOWED_ORIGINS', 'https://claude.ai')
    try {
      const foreignResponse = await mcpRequest(flow.tokens.access_token, {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'list_records',
          arguments: {} 
        },
      }, { origin: 'https://evil.example' })
      assert.strictEqual(foreignResponse.status, 403)

      const noOrigin = await mcpCallTool(flow.tokens.access_token, 2, 'list_records', {})
      assert.strictEqual(noOrigin.status, 200)

      const allowed = await mcpRequest(flow.tokens.access_token, {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: {
          name: 'list_records',
          arguments: {} 
        },
      }, { origin: 'https://claude.ai' })
      assert.strictEqual(allowed.status, 200)
      assert.strictEqual(allowed.headers.get('access-control-allow-origin'), 'https://claude.ai')
      assert.match(allowed.headers.get('vary'), /Origin/)
    } finally {
      setEnv('MCP_ALLOWED_ORIGINS', '*')
    }
  })
})
