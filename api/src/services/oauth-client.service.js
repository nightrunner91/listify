import dns from 'node:dns/promises'
import net from 'node:net'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.js'
import { oauthClients } from '../db/schema.js'
import { generateOAuthClientId } from './oauth-token.service.js'

const CIMD_DEFAULT_TTL_MS = 60 * 60 * 1000
const CIMD_MAX_TTL_MS = 24 * 60 * 60 * 1000
const CIMD_MAX_BODY_BYTES = 64 * 1024
const CIMD_TIMEOUT_MS = 5000
const CIMD_MAX_REDIRECTS = 2
const CIMD_CACHE_LIMIT = 500

const cimdCache = new Map()

export class OAuthClientError extends Error {
  constructor(error, description, statusCode = 400) {
    super(description || error)
    this.name = 'OAuthClientError'
    this.error = error
    this.description = description
    this.statusCode = statusCode
  }
}

function invalidClient(description = 'Unknown client') {
  return new OAuthClientError('invalid_client', description, 400)
}

function invalidClientMetadata(description) {
  return new OAuthClientError('invalid_client_metadata', description, 400)
}

export function clearCimdCache() {
  cimdCache.clear()
}

function isLoopbackHostname(hostname) {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
}

export function isAllowedRedirectUri(uri) {
  if (typeof uri !== 'string' || uri.length === 0 || uri.length > 2000) return false
  if (uri.includes('#')) return false

  let url
  try {
    url = new URL(uri)
  } catch {
    return false
  }

  if (url.hash) return false
  if (url.username || url.password) return false

  if (url.protocol === 'https:') return Boolean(url.hostname)
  if (url.protocol === 'http:') return isLoopbackHostname(url.hostname)
  return false
}

export function isRedirectUriRegistered(redirectUri, registeredUris) {
  if (typeof redirectUri !== 'string' || !Array.isArray(registeredUris)) return false
  if (registeredUris.includes(redirectUri)) return true
  if (!isAllowedRedirectUri(redirectUri)) return false

  const requested = new URL(redirectUri)
  // RFC 8252 §7.3: loopback redirect URIs may use any port.
  if (requested.protocol !== 'http:' || !isLoopbackHostname(requested.hostname)) return false
  requested.port = ''

  for (const candidate of registeredUris) {
    if (!isAllowedRedirectUri(candidate)) continue
    const registered = new URL(candidate)
    if (registered.protocol !== 'http:' || !isLoopbackHostname(registered.hostname)) continue
    registered.port = ''
    if (registered.toString() === requested.toString()) return true
  }
  return false
}

function validateRedirectUris(uris, errorFactory) {
  if (!Array.isArray(uris) || uris.length < 1 || uris.length > 10) {
    throw errorFactory('redirect_uris must contain between 1 and 10 URIs')
  }
  const unique = new Set()
  for (const uri of uris) {
    if (!isAllowedRedirectUri(uri)) {
      throw errorFactory('redirect_uris must use https or loopback http without a fragment')
    }
    unique.add(uri)
  }
  return [...unique]
}

function parseIPv4(address) {
  const parts = address.split('.')
  if (parts.length !== 4) return null
  const values = parts.map(part => {
    if (!/^\d{1,3}$/.test(part)) return null
    const value = Number(part)
    return value >= 0 && value <= 255 ? value : null
  })
  if (values.some(value => value === null)) return null
  return values
}

export function isPrivateIPv4(address) {
  const parts = parseIPv4(address)
  if (!parts) return true
  const [a, b, c] = parts
  if (a === 0) return true
  if (a === 10) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  if (a === 127) return true
  if (a === 169 && b === 254) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 0 && c === 0) return true
  if (a === 192 && b === 0 && c === 2) return true
  if (a === 192 && b === 168) return true
  if (a === 198 && (b === 18 || b === 19)) return true
  if (a === 198 && b === 51 && c === 100) return true
  if (a === 203 && b === 0 && c === 113) return true
  if (a >= 224) return true
  return false
}

function parseIPv6Words(address) {
  let value = address.toLowerCase()
  const zoneIndex = value.indexOf('%')
  if (zoneIndex !== -1) value = value.slice(0, zoneIndex)

  // Rewrite a dotted IPv4 tail (e.g. ::ffff:8.8.8.8) into two hex groups.
  if (value.includes('.')) {
    const lastColon = value.lastIndexOf(':')
    const ipv4Tail = lastColon >= 0 ? value.slice(lastColon + 1) : ''
    const parts = parseIPv4(ipv4Tail)
    if (parts) {
      const high = ((parts[0] << 8) | parts[1]).toString(16)
      const low = ((parts[2] << 8) | parts[3]).toString(16)
      value = `${value.slice(0, lastColon + 1)}${high}:${low}`
    }
  }

  const halves = value.split('::')
  if (halves.length > 2) return null

  const parseHalf = (half) => {
    if (!half) return []
    return half.split(':').map(part => {
      if (!/^[0-9a-f]{1,4}$/.test(part)) return null
      return parseInt(part, 16)
    })
  }

  const left = parseHalf(halves[0])
  const right = halves.length === 2 ? parseHalf(halves[1]) : []
  if (!left || !right) return null
  if (left.some(v => v === null) || right.some(v => v === null)) return null

  const missing = 8 - left.length - right.length
  if (halves.length === 2) {
    if (missing < 1) return null
    return [...left, ...Array(missing).fill(0), ...right]
  }
  if (left.length !== 8) return null
  return left
}

function embeddedIPv4FromWords(words) {
  const high = words[6]
  const low = words[7]
  return `${(high >> 8) & 0xff}.${high & 0xff}.${(low >> 8) & 0xff}.${low & 0xff}`
}

export function isPrivateIPv6(address) {
  const words = parseIPv6Words(address)
  if (!words) return true
  const [first, second] = words

  const allZeroPrefix = words.slice(0, 5).every(word => word === 0)
  const allZero = words.every(word => word === 0)

  if (allZero) return true
  if (words.slice(0, 7).every(word => word === 0) && words[7] === 1) return true

  // Unique local (fc00::/7), link local (fe80::/10), multicast (ff00::/8)
  if ((first & 0xfe00) === 0xfc00) return true
  if ((first & 0xffc0) === 0xfe80) return true
  if ((first & 0xff00) === 0xff00) return true

  // Documentation (2001:db8::/32)
  if (first === 0x2001 && second === 0x0db8) return true

  // IPv4-mapped (::ffff:0:0/96) and IPv4-compatible (::/96)
  if (allZeroPrefix && (words[5] === 0xffff || words[5] === 0)) {
    return isPrivateIPv4(embeddedIPv4FromWords(words))
  }

  // NAT64 (64:ff9b::/96)
  if (first === 0x0064 && second === 0xff9b && words.slice(2, 6).every(word => word === 0)) {
    return isPrivateIPv4(embeddedIPv4FromWords(words))
  }

  // 6to4 (2002::/16)
  if (first === 0x2002) return true

  return false
}

export function isPrivateAddress(address) {
  if (typeof address !== 'string') return true
  const version = net.isIP(address)
  if (version === 4) return isPrivateIPv4(address)
  if (version === 6) return isPrivateIPv6(address)
  return true
}

function assertSafeHostname(hostname) {
  const lower = hostname.toLowerCase()
  if (!lower || lower === 'localhost' || lower.endsWith('.localhost')) return false
  return true
}

async function assertPublicUrl(url, { requirePath = false } = {}) {
  if (url.protocol !== 'https:') return false
  if (url.username || url.password || url.hash) return false
  if (!assertSafeHostname(url.hostname)) return false
  if (requirePath && (url.pathname === '/' || url.pathname === '')) return false

  const hostname = url.hostname.startsWith('[') && url.hostname.endsWith(']')
    ? url.hostname.slice(1, -1)
    : url.hostname

  let addresses
  if (net.isIP(hostname)) {
    addresses = [{
      address: hostname,
      family: net.isIP(hostname) 
    }]
  } else {
    try {
      addresses = await dns.lookup(hostname, {
        all: true,
        verbatim: true 
      })
    } catch {
      return false
    }
  }
  if (!addresses || addresses.length === 0) return false
  return addresses.every(({ address }) => !isPrivateAddress(address))
}

function parseCacheTtlMs(cacheControl) {
  if (!cacheControl) return CIMD_DEFAULT_TTL_MS
  const value = String(cacheControl).toLowerCase()
  if (value.includes('no-store') || value.includes('no-cache')) return 0
  const match = value.match(/max-age\s*=\s*(\d+)/)
  if (!match) return CIMD_DEFAULT_TTL_MS
  const seconds = Number.parseInt(match[1], 10)
  if (!Number.isFinite(seconds)) return CIMD_DEFAULT_TTL_MS
  return Math.min(seconds * 1000, CIMD_MAX_TTL_MS)
}

async function readLimitedBody(response) {
  const contentLength = response.headers.get('content-length')
  if (contentLength && Number(contentLength) > CIMD_MAX_BODY_BYTES) {
    throw invalidClient('Client metadata document is too large')
  }
  if (!response.body) return ''

  const reader = response.body.getReader()
  const chunks = []
  let total = 0
  let finished = false
  try {
    while (!finished) {
      const {
        done, value 
      } = await reader.read()
      if (done) {
        finished = true
        break
      }
      total += value.byteLength
      if (total > CIMD_MAX_BODY_BYTES) {
        await reader.cancel()
        throw invalidClient('Client metadata document is too large')
      }
      chunks.push(Buffer.from(value))
    }
  } finally {
    reader.releaseLock?.()
  }
  return Buffer.concat(chunks).toString('utf8')
}

export function validateCimdDocument(document, expectedClientId) {
  if (!document || typeof document !== 'object' || Array.isArray(document)) {
    throw invalidClient('Client metadata document must be a JSON object')
  }
  if (document.client_id !== expectedClientId) {
    throw invalidClient('client_id in metadata document does not match its URL')
  }
  if (typeof document.client_name !== 'string' || document.client_name.trim().length === 0 ||
      document.client_name.length > 200) {
    throw invalidClient('client_name is missing or invalid')
  }
  const redirectUris = validateRedirectUris(
    document.redirect_uris,
    (description) => invalidClient(description),
  )
  return {
    clientId: expectedClientId,
    name: document.client_name.trim(),
    redirectUris,
    source: 'cimd',
    metadata: document,
  }
}

async function upsertClient(client) {
  const now = new Date()
  const [row] = await db
    .insert(oauthClients)
    .values({
      clientId: client.clientId,
      name: client.name,
      redirectUris: client.redirectUris,
      source: client.source,
      metadata: client.metadata,
      updatedAt: now,
      lastSeenAt: now,
    })
    .onConflictDoUpdate({
      target: oauthClients.clientId,
      set: {
        name: client.name,
        redirectUris: client.redirectUris,
        source: client.source,
        metadata: client.metadata,
        updatedAt: now,
        lastSeenAt: now,
      },
    })
    .returning()
  return mapClientRow(row)
}

function mapClientRow(row) {
  if (!row) return null
  return {
    clientId: row.clientId,
    name: row.name,
    redirectUris: Array.isArray(row.redirectUris) ? row.redirectUris : [],
    source: row.source,
    metadata: row.metadata,
  }
}

async function fetchCimdClient(clientId) {
  let url
  try {
    url = new URL(clientId)
  } catch {
    throw invalidClient('Invalid client_id URL')
  }
  if (url.protocol !== 'https:' || url.hash || url.username || url.password) {
    throw invalidClient('client_id must be an HTTPS URL')
  }
  if (url.pathname === '/' || url.pathname === '') {
    throw invalidClient('client_id URL must include a path')
  }
  if (!await assertPublicUrl(url, { requirePath: true })) {
    throw invalidClient('client_id URL is not allowed')
  }

  let currentUrl = url
  let response
  for (let redirects = 0; redirects <= CIMD_MAX_REDIRECTS; redirects += 1) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), CIMD_TIMEOUT_MS)
    try {
      response = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      })
    } catch {
      throw invalidClient('Could not fetch client metadata document')
    } finally {
      clearTimeout(timer)
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location')
      if (!location || redirects === CIMD_MAX_REDIRECTS) {
        throw invalidClient('Too many redirects while fetching client metadata')
      }
      let nextUrl
      try {
        nextUrl = new URL(location, currentUrl)
      } catch {
        throw invalidClient('Invalid redirect in client metadata response')
      }
      if (!await assertPublicUrl(nextUrl)) {
        throw invalidClient('Client metadata redirect target is not allowed')
      }
      currentUrl = nextUrl
      continue
    }
    break
  }

  if (!response || !response.ok) {
    throw invalidClient('Client metadata request failed')
  }

  const text = await readLimitedBody(response)
  let document
  try {
    document = JSON.parse(text)
  } catch {
    throw invalidClient('Client metadata document is not valid JSON')
  }

  const client = validateCimdDocument(document, clientId)
  const ttlMs = parseCacheTtlMs(response.headers.get('cache-control'))

  const saved = await upsertClient(client)
  const cached = {
    client: saved,
    expiresAt: Date.now() + ttlMs 
  }

  if (ttlMs > 0) {
    // Keep the cache bounded; Map preserves insertion order.
    for (const [key, entry] of cimdCache) {
      if (entry.expiresAt <= Date.now()) cimdCache.delete(key)
    }
    while (cimdCache.size >= CIMD_CACHE_LIMIT) {
      const oldestKey = cimdCache.keys().next().value
      cimdCache.delete(oldestKey)
    }
    cimdCache.set(clientId, cached)
  }

  return saved
}

export async function findStoredClient(clientId) {
  if (typeof clientId !== 'string' || !clientId) return null
  const [row] = await db
    .select()
    .from(oauthClients)
    .where(eq(oauthClients.clientId, clientId))
    .limit(1)
  return mapClientRow(row)
}

export async function resolveClient(clientId) {
  if (typeof clientId !== 'string' || clientId.length === 0 || clientId.length > 500) {
    throw invalidClient('Missing or invalid client_id')
  }

  if (clientId.startsWith('lfy_client_')) {
    const [row] = await db
      .select()
      .from(oauthClients)
      .where(eq(oauthClients.clientId, clientId))
      .limit(1)
    if (!row) throw invalidClient('Unknown client')
    return mapClientRow(row)
  }

  const cached = cimdCache.get(clientId)
  if (cached && cached.expiresAt > Date.now()) return cached.client

  return fetchCimdClient(clientId)
}

export function validateDcrRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalidClientMetadata('Request body must be a JSON object')
  }

  const redirectUris = validateRedirectUris(body.redirect_uris, invalidClientMetadata)

  if (typeof body.client_name !== 'string' || body.client_name.trim().length === 0 ||
      body.client_name.length > 200) {
    throw invalidClientMetadata('client_name must be a string between 1 and 200 characters')
  }

  const tokenEndpointAuthMethod = body.token_endpoint_auth_method ?? 'none'
  if (tokenEndpointAuthMethod !== 'none') {
    throw invalidClientMetadata('Only public clients with token_endpoint_auth_method "none" are supported')
  }

  const supportedGrantTypes = ['authorization_code', 'refresh_token']
  let grantTypes = body.grant_types ?? supportedGrantTypes
  if (!Array.isArray(grantTypes) || grantTypes.length === 0 ||
      grantTypes.some(type => typeof type !== 'string' || !supportedGrantTypes.includes(type))) {
    throw invalidClientMetadata('grant_types must contain only authorization_code and refresh_token')
  }
  grantTypes = [...new Set(grantTypes)]

  const responseTypes = body.response_types ?? ['code']
  if (!Array.isArray(responseTypes) || responseTypes.length !== 1 || responseTypes[0] !== 'code') {
    throw invalidClientMetadata('response_types must be ["code"]')
  }

  const applicationType = body.application_type ?? 'web'
  if (applicationType !== 'native' && applicationType !== 'web') {
    throw invalidClientMetadata('application_type must be "native" or "web"')
  }

  return {
    redirectUris,
    clientName: body.client_name.trim(),
    tokenEndpointAuthMethod,
    grantTypes,
    responseTypes,
    applicationType,
  }
}

export async function registerDcrClient(body) {
  const metadata = validateDcrRequest(body)
  const clientId = generateOAuthClientId()

  const row = {
    clientId,
    name: metadata.clientName,
    redirectUris: metadata.redirectUris,
    source: 'dcr',
    metadata: body,
    updatedAt: new Date(),
    lastSeenAt: new Date(),
  }

  await db.insert(oauthClients).values(row)

  return {
    client_id: clientId,
    client_name: metadata.clientName,
    redirect_uris: metadata.redirectUris,
    token_endpoint_auth_method: metadata.tokenEndpointAuthMethod,
    grant_types: metadata.grantTypes,
    response_types: metadata.responseTypes,
  }
}
