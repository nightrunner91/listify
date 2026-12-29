import { LOGIN_ACCOUNT_THROTTLE } from '../config/rate-limit.js'

const MAX_TRACKED_ACCOUNTS = 10000

/**
 * In-memory per-account failure tracker with a fixed lockout threshold.
 * Counters live in process memory, matching the rate-limit store; keep the
 * API at a single replica or move both stores to Redis before scaling out.
 */
export function createLoginThrottle(options = {}) {
  const {
    maxFailures = LOGIN_ACCOUNT_THROTTLE.maxFailures,
    windowMs = LOGIN_ACCOUNT_THROTTLE.windowMs,
    lockMs = LOGIN_ACCOUNT_THROTTLE.lockMs,
  } = options
  const entries = new Map()

  function prune(now) {
    for (const [key, entry] of entries) {
      const expiredLock = entry.lockedUntil && entry.lockedUntil <= now
      const staleFailures = !entry.lockedUntil &&
        entry.failures.length > 0 &&
        now - entry.failures[entry.failures.length - 1] >= windowMs
      if (expiredLock || staleFailures) entries.delete(key)
      else if (!entry.lockedUntil && entry.failures.length === 0) entries.delete(key)
    }
  }

  function getEntry(key, now) {
    const entry = entries.get(key)
    if (!entry) return null
    if (entry.lockedUntil) {
      if (entry.lockedUntil <= now) {
        entries.delete(key)
        return null
      }
      return entry
    }
    if (entry.failures.length === 0) {
      entries.delete(key)
      return null
    }
    if (now - entry.failures[entry.failures.length - 1] >= windowMs) {
      entries.delete(key)
      return null
    }
    return entry
  }

  function check(key, now = Date.now()) {
    const entry = getEntry(key, now)
    if (entry?.lockedUntil) {
      return {
        allowed: false,
        retryAfterMs: entry.lockedUntil - now,
      }
    }
    return {
      allowed: true,
      retryAfterMs: 0,
    }
  }

  function recordFailure(key, now = Date.now()) {
    if (entries.size >= MAX_TRACKED_ACCOUNTS) prune(now)
    if (entries.size >= MAX_TRACKED_ACCOUNTS) {
      const oldestKey = entries.keys().next().value
      if (oldestKey !== undefined) entries.delete(oldestKey)
    }

    const entry = getEntry(key, now) ?? {
      failures: [],
      lockedUntil: 0 
    }
    entry.failures = entry.failures.filter(timestamp => now - timestamp < windowMs)
    entry.failures.push(now)

    if (entry.failures.length >= maxFailures) {
      entry.lockedUntil = now + lockMs
      entry.failures = []
      entries.set(key, entry)
      return {
        locked: true,
        retryAfterMs: lockMs,
      }
    }

    entries.set(key, entry)
    return {
      locked: false,
      retryAfterMs: 0,
    }
  }

  function reset(key) {
    entries.delete(key)
  }

  function clear() {
    entries.clear()
  }

  return {
    check,
    recordFailure,
    reset,
    clear,
    get size() {
      return entries.size
    },
  }
}

export const loginThrottle = createLoginThrottle()
