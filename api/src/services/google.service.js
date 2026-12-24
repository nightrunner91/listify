import {
  createHash, randomBytes 
} from 'node:crypto'
import {
  createRemoteJWKSet, jwtVerify 
} from 'jose'
import { nanoid } from 'nanoid'
import {
  and, eq, lt 
} from 'drizzle-orm'
import { db } from '../db/index.js'
import {
  oauthCodes,
  users,
  userSettings,
} from '../db/schema.js'

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const GOOGLE_JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com']

const OAUTH_CODE_TTL_MS = 2 * 60 * 1000

export const OAUTH_STATE_COOKIE = 'listify_oauth_state'

function oauthError(message, statusCode, code) {
  return Object.assign(new Error(message), {
    statusCode,
    code 
  })
}

export function isGoogleOAuthConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
}

function requireGoogleConfig() {
  if (!isGoogleOAuthConfigured()) {
    throw oauthError('Google sign-in is not configured', 503, 'OAUTH_NOT_CONFIGURED')
  }
  return {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  }
}

export function getGoogleRedirectUri(request) {
  if (process.env.GOOGLE_OAUTH_REDIRECT_URI) {
    return process.env.GOOGLE_OAUTH_REDIRECT_URI
  }
  const proto = request.headers['x-forwarded-proto']?.split(',')[0]?.trim() || request.protocol
  const host = request.headers['x-forwarded-host']?.split(',')[0]?.trim() || request.headers.host
  return `${proto}://${host}/api/auth/google/callback`
}

export function getFrontendUrl() {
  const raw = process.env.FRONTEND_URL
    || (process.env.FRONTEND_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean)[0]
    || 'http://localhost:5173'
  return raw.replace(/\/+$/, '')
}

export function buildFrontendRedirect(pathAndQuery) {
  return `${getFrontendUrl()}/cabinet/#${pathAndQuery}`
}

export function generateOAuthState() {
  return randomBytes(32).toString('hex')
}

export function buildGoogleAuthUrl({
  state, redirectUri 
}) {
  const { clientId } = requireGoogleConfig()
  const url = new URL(GOOGLE_AUTH_URL)
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', 'openid email profile')
  url.searchParams.set('state', state)
  url.searchParams.set('prompt', 'select_account')
  return url.toString()
}

/**
 * Exchanges the authorization code for Google tokens and verifies the ID token.
 * Returns the Google profile (sub + verified email).
 */
export async function exchangeGoogleCode({
  code, redirectUri 
}) {
  const {
    clientId, clientSecret 
  } = requireGoogleConfig()

  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
    signal: AbortSignal.timeout(10_000),
  })

  const tokens = await response.json().catch(() => null)
  if (!response.ok || !tokens?.id_token) {
    throw oauthError('Google token exchange failed', 502, 'OAUTH_EXCHANGE_FAILED')
  }

  let payload
  try {
    const verified = await jwtVerify(tokens.id_token, GOOGLE_JWKS, {
      issuer: GOOGLE_ISSUERS,
      audience: clientId,
    })
    payload = verified.payload
  } catch {
    throw oauthError('Invalid Google ID token', 502, 'OAUTH_INVALID_TOKEN')
  }

  if (!payload.sub || typeof payload.email !== 'string' || payload.email_verified !== true) {
    throw oauthError('Google account has no verified email', 401, 'OAUTH_EMAIL_UNVERIFIED')
  }

  return {
    sub: String(payload.sub),
    email: payload.email.toLowerCase().trim(),
    name: typeof payload.name === 'string' ? payload.name : null,
  }
}

/**
 * Finds the user for a Google profile, links an existing email account or
 * creates a new OAuth-only account (password stays null).
 */
export async function findOrCreateGoogleUser({
  sub, email 
}) {
  const [byGoogleId] = await db
    .select()
    .from(users)
    .where(eq(users.googleId, sub))
    .limit(1)

  if (byGoogleId) return byGoogleId

  const [byEmail] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1)

  if (byEmail) {
    if (byEmail.googleId && byEmail.googleId !== sub) {
      throw oauthError('This email is linked to another Google account', 409, 'OAUTH_ACCOUNT_CONFLICT')
    }
    const [linked] = await db
      .update(users)
      .set({
        googleId: sub,
        updatedAt: new Date() 
      })
      .where(eq(users.id, byEmail.id))
      .returning()
    return linked
  }

  const [created] = await db
    .insert(users)
    .values({
      email,
      password: null,
      googleId: sub,
      username: `User-${nanoid(5)}`,
      avatarSeed: nanoid(10),
      handle: nanoid(8),
    })
    .returning()

  await db.insert(userSettings).values({ userId: created.id }).onConflictDoNothing()

  return created
}

function hashCode(rawCode) {
  return createHash('sha256').update(rawCode).digest('hex')
}

/**
 * Creates a one-time code the SPA can exchange for Listify tokens.
 */
export async function createOAuthCode(userId) {
  await db.delete(oauthCodes).where(lt(oauthCodes.expiresAt, new Date()))

  const rawCode = randomBytes(32).toString('base64url')
  await db.insert(oauthCodes).values({
    userId,
    codeHash: hashCode(rawCode),
    expiresAt: new Date(Date.now() + OAUTH_CODE_TTL_MS),
  })
  return rawCode
}

/**
 * Consumes a one-time code and returns the user id, or null if it is unknown/expired.
 */
export async function consumeOAuthCode(rawCode) {
  if (typeof rawCode !== 'string' || !rawCode) return null

  const [row] = await db
    .delete(oauthCodes)
    .where(and(eq(oauthCodes.codeHash, hashCode(rawCode))))
    .returning()

  if (!row || row.expiresAt.getTime() <= Date.now()) return null
  return row.userId
}
