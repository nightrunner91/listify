import {
  create,
  deriveHmacKeySecret,
  CappedMap
} from 'altcha-lib/frameworks/fastify'
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2'

const DEFAULT_COST = 10_000
const CHALLENGE_TTL_MS = 10 * 60 * 1000
const MAX_USED_CHALLENGES = 10_000

/**
 * Builds the self-hosted ALTCHA captcha instance.
 * Returns null when no HMAC secret is configured, which disables the captcha.
 */
export async function createCaptcha({
  secret = process.env.ALTCHA_HMAC_SECRET,
  cost = DEFAULT_COST,
  ttlMs = CHALLENGE_TTL_MS,
  maxUsed = MAX_USED_CHALLENGES,
} = {}) {
  if (!secret) return null

  const altcha = create({
    hmacSignatureSecret: secret,
    hmacKeySignatureSecret: await deriveHmacKeySecret(secret),
    createChallengeParameters: () => ({
      algorithm: 'PBKDF2/SHA-256',
      cost,
      expiresAt: new Date(Date.now() + ttlMs),
    }),
    deriveKey,
    store: new CappedMap({ maxSize: maxUsed }),
  })

  return {
    challengeHandler: altcha.challengeHandler,
    middleware: altcha.middleware({ throwOnFailure: false }),
  }
}
