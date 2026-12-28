export const AUTH_REDIRECT_KEY = 'listify_auth_redirect'

const AUTH_ROUTES = ['/login', '/register', '/auth/google/callback']
const MAX_REDIRECT_LENGTH = 2000

/**
 * Accepts only internal application paths. External URLs, protocol-relative
 * paths, backslashes and auth routes fall back to `fallback`.
 */
export function sanitizeRedirect(raw, fallback = '/') {
  if (typeof raw !== 'string') return fallback

  const value = raw.trim()
  if (!value || value.length > MAX_REDIRECT_LENGTH) return fallback
  if (!value.startsWith('/') || value.startsWith('//')) return fallback
  if (value.includes('\\')) return fallback
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code < 0x20 || code === 0x7f) return fallback
  }

  const pathPart = value.split(/[?#]/)[0] || '/'
  const normalizedPath = pathPart.length > 1
    ? pathPart.replace(/\/+$/, '')
    : pathPart

  if (AUTH_ROUTES.includes(normalizedPath)) return fallback

  return value
}

export function rememberRedirect(raw) {
  const safe = sanitizeRedirect(raw, '')
  if (!safe) return
  try {
    sessionStorage.setItem(AUTH_REDIRECT_KEY, safe)
  } catch {
    // Storage can be unavailable in private/embedded contexts.
  }
}

export function peekRedirect(fallback = '/') {
  try {
    const raw = sessionStorage.getItem(AUTH_REDIRECT_KEY)
    if (!raw) return fallback
    const safe = sanitizeRedirect(raw, '')
    if (!safe) {
      sessionStorage.removeItem(AUTH_REDIRECT_KEY)
      return fallback
    }
    return safe
  } catch {
    return fallback
  }
}

export function consumeRedirect(fallback = '/') {
  const target = peekRedirect(fallback)
  try {
    sessionStorage.removeItem(AUTH_REDIRECT_KEY)
  } catch {
    // Ignore storage failures.
  }
  return target
}
