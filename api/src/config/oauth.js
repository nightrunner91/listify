/**
 * OAuth / MCP configuration.
 *
 * The API is both the MCP resource server and its authorization server, so
 * the canonical resource is `${API_PUBLIC_URL}/mcp` and the issuer is
 * `${API_PUBLIC_URL}`. Public URLs are normalized without a trailing slash.
 */

function normalizeUrl(raw) {
  return String(raw).trim().replace(/\/+$/, '')
}

export function getApiPublicUrl() {
  const raw = process.env.API_PUBLIC_URL?.trim()
  if (raw) return normalizeUrl(raw)
  return 'http://localhost:3001'
}

export function getMcpResource() {
  return `${getApiPublicUrl()}/mcp`
}

export function getFrontendUrl() {
  const raw = process.env.FRONTEND_URL?.trim()
  if (raw) return normalizeUrl(raw)
  return 'http://localhost:5173'
}

export function getProtectedResourceMetadataUrl() {
  return `${getApiPublicUrl()}/.well-known/oauth-protected-resource`
}

/**
 * Returns `'*'` or an array of allowed origin strings.
 */
export function getMcpAllowedOrigins() {
  const raw = process.env.MCP_ALLOWED_ORIGINS?.trim()
  if (!raw || raw === '*') return '*'
  const origins = raw
    .split(',')
    .map(origin => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean)
  if (origins.length === 0 || origins.includes('*')) return '*'
  return origins
}

/**
 * Fail-fast validation for production starts. In development localhost
 * defaults are allowed.
 */
export function validateOAuthConfig() {
  if (process.env.NODE_ENV !== 'production') return

  const raw = process.env.API_PUBLIC_URL?.trim()
  if (!raw) {
    throw new Error('API_PUBLIC_URL is required in production (e.g. https://api.example.com)')
  }

  let url
  try {
    url = new URL(raw)
  } catch {
    throw new Error(`API_PUBLIC_URL must be a valid URL, got "${raw}"`)
  }

  if (url.protocol !== 'https:') {
    throw new Error('API_PUBLIC_URL must use https in production')
  }
  if (url.search || url.hash || url.username || url.password) {
    throw new Error('API_PUBLIC_URL must not contain credentials, query or fragment')
  }
}
