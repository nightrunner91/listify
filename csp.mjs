import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/* Security headers shared by the production static server (server.mjs) and the Vite dev/preview
   servers, so every environment serves the same CSP and Permissions-Policy.

   The CSP is hash-based for inline scripts: the landing's prerendered JSON-LD and locale redirect
   get a sha256 each, computed from the HTML as served, while everything else is loaded from
   'self'. Styles keep 'unsafe-inline' because Naive UI injects its theme styles at runtime and Vue
   binds inline style attributes. */

export const PERMISSIONS_POLICY = [
  'accelerometer=()',
  'autoplay=()',
  'camera=()',
  'display-capture=()',
  'encrypted-media=()',
  'geolocation=()',
  'gyroscope=()',
  'magnetometer=()',
  'microphone=()',
  'midi=()',
  'payment=()',
  'picture-in-picture=()',
  'publickey-credentials-get=()',
  'screen-wake-lock=()',
  'serial=()',
  'usb=()',
  'xr-spatial-tracking=()',
].join(', ')

/* Matches the API's Helmet defaults (helmet 8: one year, includeSubDomains). */
export const STRICT_TRANSPORT_SECURITY = 'max-age=31536000; includeSubDomains'

const INLINE_SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi

/** sha256 CSP source expressions for every inline <script> in an HTML document. */
export function inlineScriptHashes(html) {
  const hashes = new Set()
  for (const match of String(html).matchAll(INLINE_SCRIPT)) {
    const attrs = match[1] || ''
    if (/\bsrc\s*=/i.test(attrs)) continue
    const body = match[2] || ''
    if (!body) continue
    hashes.add(`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`)
  }
  return [...hashes]
}

/** Normalise a configured API base URL (with or without protocol/path) to its origin. */
export function apiOriginFromUrl(value) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    return new URL(withProtocol).origin
  } catch {
    return null
  }
}

/** Unique valid origins from a list of URLs or origins. */
export function resolveApiOrigins(...values) {
  return [...new Set(values.map(apiOriginFromUrl).filter(Boolean))]
}

export function buildCsp({
  scriptHashes = [],
  apiOrigins = [],
  dev = false,
} = {}) {
  const connect = ["'self'", ...apiOrigins]
  if (dev) connect.push('ws:', 'wss:')
  const scripts = ["'self'", ...scriptHashes]

  return [
    "default-src 'self'",
    `script-src ${[...new Set(scripts)].join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
    /* DiceBear avatars are still requested until R07 serves them from our own origin. */
    "img-src 'self' data: blob: https://api.dicebear.com",
    "font-src 'self'",
    `connect-src ${[...new Set(connect)].join(' ')}`,
    "media-src 'self'",
    /* ALTCHA's bundled proof-of-work worker is created from a Blob URL. */
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join('; ')
}

export function securityHeaders({
  scriptHashes = [],
  apiOrigins = [],
  dev = false,
} = {}) {
  return {
    'Content-Security-Policy': buildCsp({
      scriptHashes,
      apiOrigins,
      dev,
    }),
    'Permissions-Policy': PERMISSIONS_POLICY,
    'Strict-Transport-Security': STRICT_TRANSPORT_SECURITY,
  }
}

/* The build writes the API origin baked into the frontend (VITE_API_URL) next to the static files,
   so preview/server know which origin the built bundle calls even when the variable is not in
   their runtime environment. */
export function readBuildApiOrigin(distRoot) {
  try {
    const raw = readFileSync(resolve(distRoot, 'csp-meta.json'), 'utf8')
    return apiOriginFromUrl(JSON.parse(raw).apiOrigin)
  } catch {
    return null
  }
}
