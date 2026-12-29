export const GLOBAL_RATE_LIMIT = {
  max: 200,
  timeWindow: '1 minute',
}

/** Per-IP login limit shared by the route and its tests. */
export const LOGIN_IP_RATE_LIMIT = {
  max: 20,
  timeWindow: '15 minutes',
}

/**
 * Per-account brute-force protection. Complements the per-IP limit so that a
 * shared NAT address does not block everyone and an attacker rotating IPs
 * still hits a threshold on the target account.
 */
export const LOGIN_ACCOUNT_THROTTLE = {
  maxFailures: 5,
  windowMs: 15 * 60 * 1000,
  lockMs: 15 * 60 * 1000,
}

/**
 * Parse TRUST_PROXY into a value Fastify accepts for `trustProxy`.
 * Production sits behind the Railway edge, which overwrites X-Forwarded-For
 * and X-Real-IP with the real connecting client address, so trusting the
 * forwarded headers is safe there. Development defaults to false unless the
 * API is explicitly put behind a trusted proxy.
 *
 * Fastify 5 no longer supports numeric hop counts (they cannot validate the
 * immediate peer), so the override is a boolean or a trusted IP/CIDR string.
 */
export function parseTrustProxy(
  value = process.env.TRUST_PROXY,
  nodeEnv = process.env.NODE_ENV,
) {
  const fallback = nodeEnv === 'production'

  if (value === undefined || value === null || String(value).trim() === '') {
    return fallback
  }

  const normalized = String(value).trim().toLowerCase()
  if (normalized === 'true') return true
  if (normalized === 'false') return false

  // Allow an explicit trusted proxy IP/CIDR list for non-Railway deployments.
  return String(value).trim()
}

/**
 * Shared key generator for the global and per-route limits. Per-route configs
 * inherit this from the global plugin, so every counter uses the real client
 * IP resolved through trustProxy.
 */
export function rateLimitKeyGenerator(request) {
  return request.ip
}
