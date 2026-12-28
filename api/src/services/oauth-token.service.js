import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto'
import {
  and,
  eq,
  gt,
  isNull,
} from 'drizzle-orm'
import {
  OAuthError,
  OAuthErrorCode,
} from '@modelcontextprotocol/server'
import { db } from '../db/index.js'
import {
  oauthAccessTokens,
  oauthAuthorizationCodes,
  oauthGrants,
  oauthRefreshTokens,
} from '../db/schema.js'
import { getMcpResource } from '../config/oauth.js'

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000
export const AUTHORIZATION_CODE_TTL_MS = 5 * 60 * 1000
export const AUTHORIZATION_REQUEST_TTL_MS = 10 * 60 * 1000

export const ACCESS_TOKEN_PREFIX = 'lfy_oat_'
export const REFRESH_TOKEN_PREFIX = 'lfy_rt_'
export const AUTHORIZATION_CODE_PREFIX = 'lfy_ac_'
export const CLIENT_ID_PREFIX = 'lfy_client_'

export const VALID_SCOPES = ['read', 'write']

export class OAuthTokenError extends Error {
  constructor(error, description) {
    super(description || error)
    this.name = 'OAuthTokenError'
    this.error = error
    this.description = description
  }
}

function randomToken() {
  return randomBytes(32).toString('base64url')
}

export function sha256(value) {
  return createHash('sha256').update(String(value)).digest('hex')
}

export function generateAccessToken() {
  return `${ACCESS_TOKEN_PREFIX}${randomToken()}`
}

export function generateRefreshToken() {
  return `${REFRESH_TOKEN_PREFIX}${randomToken()}`
}

export function generateAuthorizationCode() {
  return `${AUTHORIZATION_CODE_PREFIX}${randomToken()}`
}

export function generateOAuthClientId() {
  return `${CLIENT_ID_PREFIX}${randomBytes(24).toString('base64url')}`
}

export function isValidCodeChallenge(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43,128}$/.test(value)
}

export function isValidCodeVerifier(value) {
  return typeof value === 'string' && /^[A-Za-z0-9\-._~]{43,128}$/.test(value)
}

export function computePkceChallenge(verifier) {
  return createHash('sha256').update(verifier).digest('base64url')
}

export function verifyPkce(verifier, challenge) {
  if (!isValidCodeVerifier(verifier) || !isValidCodeChallenge(challenge)) return false
  const computed = computePkceChallenge(verifier)
  const a = Buffer.from(computed)
  const b = Buffer.from(challenge)
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Normalizes an OAuth `scope` parameter:
 * - absent/empty => "read write"
 * - only "read" / "write" allowed
 * - "write" requires "read"
 * - duplicates removed
 * Returns null when the scope set is invalid.
 */
export function normalizeScopes(raw) {
  if (raw === undefined || raw === null) return 'read write'
  if (typeof raw !== 'string') return null

  const parts = raw.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'read write'

  const unique = [...new Set(parts)]
  if (unique.some(scope => !VALID_SCOPES.includes(scope))) return null
  if (!unique.includes('read')) return null

  return unique.includes('write') ? 'read write' : 'read'
}

export function scopesToArray(scopes) {
  return String(scopes || '').trim().split(/\s+/).filter(Boolean)
}

export function hasScope(scopes, required) {
  return scopesToArray(scopes).includes(required)
}

export function requireScope(scopes, required) {
  if (!hasScope(scopes, required)) {
    throw new OAuthTokenError('insufficient_scope', `Scope "${required}" is required`)
  }
}

async function createAccessToken(tx, {
  grantId, userId, clientId, scopes, resource 
}) {
  const raw = generateAccessToken()
  const [row] = await tx
    .insert(oauthAccessTokens)
    .values({
      tokenHash: sha256(raw),
      prefix: raw.slice(0, 24),
      grantId,
      userId,
      clientId,
      scopes,
      resource,
      expiresAt: new Date(Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000),
    })
    .returning()
  return {
    raw,
    row 
  }
}

async function createRefreshToken(tx, {
  grantId, userId, clientId, scopes, resource, familyId, parentId = null,
}) {
  const raw = generateRefreshToken()
  const [row] = await tx
    .insert(oauthRefreshTokens)
    .values({
      tokenHash: sha256(raw),
      grantId,
      userId,
      clientId,
      scopes,
      resource,
      familyId,
      parentId,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    })
    .returning()
  return {
    raw,
    row 
  }
}

async function issueTokenPair(tx, grant, options = {}) {
  const familyId = options.familyId ?? randomUUID()
  const parentId = options.parentId ?? null

  const access = await createAccessToken(tx, {
    grantId: grant.id,
    userId: grant.userId,
    clientId: grant.clientId,
    scopes: grant.scopes,
    resource: grant.resource,
  })
  const refresh = await createRefreshToken(tx, {
    grantId: grant.id,
    userId: grant.userId,
    clientId: grant.clientId,
    scopes: grant.scopes,
    resource: grant.resource,
    familyId,
    parentId,
  })

  return {
    accessToken: access.raw,
    refreshToken: refresh.raw,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    scope: grant.scopes,
    refreshTokenId: refresh.row.id,
  }
}

export async function createAuthorizationCode({
  userId,
  clientId,
  redirectUri,
  scopes,
  resource,
  codeChallenge,
}, tx = db) {
  const code = generateAuthorizationCode()
  const [row] = await tx
    .insert(oauthAuthorizationCodes)
    .values({
      codeHash: sha256(code),
      clientId,
      userId,
      redirectUri,
      scopes,
      resource,
      codeChallenge,
      expiresAt: new Date(Date.now() + AUTHORIZATION_CODE_TTL_MS),
    })
    .returning()
  return {
    code,
    row 
  }
}

export async function exchangeAuthorizationCode({
  code,
  clientId,
  redirectUri,
  codeVerifier,
  resource,
}) {
  if (!code || !clientId || !redirectUri || !codeVerifier) {
    throw new OAuthTokenError('invalid_request', 'Missing required token parameters')
  }

  if (resource !== undefined && resource !== null && resource !== '' && resource !== getMcpResource()) {
    throw new OAuthTokenError('invalid_target', 'Resource does not match this MCP server')
  }

  const codeHash = sha256(code)
  const [codeRow] = await db
    .select()
    .from(oauthAuthorizationCodes)
    .where(eq(oauthAuthorizationCodes.codeHash, codeHash))
    .limit(1)

  const now = new Date()
  if (!codeRow || codeRow.consumedAt || codeRow.expiresAt <= now) {
    throw new OAuthTokenError('invalid_grant', 'Authorization code is invalid or expired')
  }
  if (codeRow.clientId !== clientId || codeRow.redirectUri !== redirectUri) {
    throw new OAuthTokenError('invalid_grant', 'Authorization code was issued to another client or redirect_uri')
  }
  if (codeRow.resource !== getMcpResource()) {
    throw new OAuthTokenError('invalid_grant', 'Authorization code was issued for another resource')
  }
  if (!verifyPkce(codeVerifier, codeRow.codeChallenge)) {
    throw new OAuthTokenError('invalid_grant', 'Invalid code_verifier')
  }

  const result = await db.transaction(async (tx) => {
    const [consumed] = await tx
      .update(oauthAuthorizationCodes)
      .set({ consumedAt: new Date() })
      .where(and(
        eq(oauthAuthorizationCodes.id, codeRow.id),
        isNull(oauthAuthorizationCodes.consumedAt),
        gt(oauthAuthorizationCodes.expiresAt, new Date()),
      ))
      .returning()

    if (!consumed) {
      return { consumed: false }
    }

    const [grant] = await tx
      .select()
      .from(oauthGrants)
      .where(and(
        eq(oauthGrants.userId, consumed.userId),
        eq(oauthGrants.clientId, consumed.clientId),
        eq(oauthGrants.resource, consumed.resource),
        isNull(oauthGrants.revokedAt),
      ))
      .limit(1)

    if (!grant) {
      return {
        consumed: true,
        grant: null 
      }
    }

    const tokens = await issueTokenPair(tx, grant)
    return {
      consumed: true,
      grant,
      tokens 
    }
  })

  if (!result.consumed) {
    throw new OAuthTokenError('invalid_grant', 'Authorization code is invalid or expired')
  }
  if (!result.grant || !result.tokens) {
    throw new OAuthTokenError('invalid_grant', 'Grant has been revoked')
  }

  return result.tokens
}

async function revokeGrantInTx(tx, grantId, now = new Date()) {
  await tx
    .update(oauthGrants)
    .set({ revokedAt: now })
    .where(and(eq(oauthGrants.id, grantId), isNull(oauthGrants.revokedAt)))

  await tx
    .update(oauthAccessTokens)
    .set({ revokedAt: now })
    .where(and(eq(oauthAccessTokens.grantId, grantId), isNull(oauthAccessTokens.revokedAt)))

  await tx
    .update(oauthRefreshTokens)
    .set({ revokedAt: now })
    .where(and(eq(oauthRefreshTokens.grantId, grantId), isNull(oauthRefreshTokens.revokedAt)))
}

export async function revokeGrantById(grantId, tx = db) {
  await revokeGrantInTx(tx, grantId)
}

export async function revokeTokensForGrant(grantId, tx = db) {
  const now = new Date()
  await tx
    .update(oauthAccessTokens)
    .set({ revokedAt: now })
    .where(and(eq(oauthAccessTokens.grantId, grantId), isNull(oauthAccessTokens.revokedAt)))
  await tx
    .update(oauthRefreshTokens)
    .set({ revokedAt: now })
    .where(and(eq(oauthRefreshTokens.grantId, grantId), isNull(oauthRefreshTokens.revokedAt)))
}

export async function refreshOAuthTokens({
  refreshToken, clientId, resource 
}) {
  if (!refreshToken || !clientId) {
    throw new OAuthTokenError('invalid_request', 'Missing refresh_token or client_id')
  }
  if (resource !== undefined && resource !== null && resource !== '' && resource !== getMcpResource()) {
    throw new OAuthTokenError('invalid_target', 'Resource does not match this MCP server')
  }

  const tokenHash = sha256(refreshToken)

  const result = await db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(oauthRefreshTokens)
      .where(eq(oauthRefreshTokens.tokenHash, tokenHash))
      .for('update')
      .limit(1)

    if (!row) return { error: 'invalid_grant' }
    if (row.clientId !== clientId) return { error: 'invalid_grant' }

    const now = new Date()

    const [grant] = await tx
      .select()
      .from(oauthGrants)
      .where(eq(oauthGrants.id, row.grantId))
      .for('update')
      .limit(1)

    // Reuse of a rotated/revoked token revokes the entire grant family.
    if (row.rotatedAt || row.revokedAt || !grant || grant.revokedAt) {
      await revokeGrantInTx(tx, row.grantId, now)
      return {
        error: 'invalid_grant',
        revoked: true 
      }
    }

    if (row.resource !== getMcpResource()) return { error: 'invalid_grant' }
    if (resource && row.resource !== resource) return { error: 'invalid_target' }
    if (row.expiresAt <= now) return {
      error: 'invalid_grant',
      expired: true 
    }

    await tx
      .update(oauthRefreshTokens)
      .set({ rotatedAt: now })
      .where(eq(oauthRefreshTokens.id, row.id))

    const tokens = await issueTokenPair(tx, grant, {
      familyId: row.familyId,
      parentId: row.id,
    })
    return { tokens }
  })

  if (result.error) {
    if (result.error === 'invalid_target') {
      throw new OAuthTokenError('invalid_target', 'Resource does not match this MCP server')
    }
    throw new OAuthTokenError('invalid_grant', result.revoked
      ? 'Refresh token reuse detected; grant revoked'
      : 'Refresh token is invalid or expired')
  }

  return result.tokens
}

export async function revokeOAuthToken({
  token, clientId 
}) {
  if (!token || typeof token !== 'string') return

  const tokenHash = sha256(token)

  const [access] = await db
    .select()
    .from(oauthAccessTokens)
    .where(eq(oauthAccessTokens.tokenHash, tokenHash))
    .limit(1)

  if (access) {
    if (!clientId || access.clientId === clientId) {
      await db
        .update(oauthAccessTokens)
        .set({ revokedAt: new Date() })
        .where(and(eq(oauthAccessTokens.id, access.id), isNull(oauthAccessTokens.revokedAt)))
    }
    return
  }

  const [refresh] = await db
    .select()
    .from(oauthRefreshTokens)
    .where(eq(oauthRefreshTokens.tokenHash, tokenHash))
    .limit(1)

  if (refresh) {
    if (!clientId || refresh.clientId === clientId) {
      await db.transaction(async (tx) => {
        await revokeGrantInTx(tx, refresh.grantId)
      })
    }
  }
}

/**
 * Verifies an opaque Listify OAuth access token and returns MCP AuthInfo.
 * Throws OAuthError(InvalidToken) for unknown, expired or revoked tokens.
 */
export async function verifyOAuthAccessToken(token) {
  if (typeof token !== 'string' || !token.startsWith(ACCESS_TOKEN_PREFIX)) {
    throw new OAuthError(OAuthErrorCode.InvalidToken, 'Invalid access token')
  }

  const tokenHash = sha256(token)
  const [row] = await db
    .select({
      token: oauthAccessTokens,
      grantRevokedAt: oauthGrants.revokedAt,
      grantLastUsedAt: oauthGrants.lastUsedAt,
    })
    .from(oauthAccessTokens)
    .innerJoin(oauthGrants, eq(oauthAccessTokens.grantId, oauthGrants.id))
    .where(eq(oauthAccessTokens.tokenHash, tokenHash))
    .limit(1)

  if (!row) {
    throw new OAuthError(OAuthErrorCode.InvalidToken, 'Unknown access token')
  }

  const accessToken = row.token
  const now = new Date()

  if (accessToken.revokedAt) {
    throw new OAuthError(OAuthErrorCode.InvalidToken, 'Access token has been revoked')
  }
  if (accessToken.expiresAt <= now) {
    throw new OAuthError(OAuthErrorCode.InvalidToken, 'Access token has expired')
  }
  if (row.grantRevokedAt) {
    throw new OAuthError(OAuthErrorCode.InvalidToken, 'Grant has been revoked')
  }
  if (accessToken.resource !== getMcpResource()) {
    throw new OAuthError(OAuthErrorCode.InvalidToken, 'Access token was issued for another resource')
  }

  const staleThreshold = 60 * 1000
  if (!accessToken.lastUsedAt || now.getTime() - accessToken.lastUsedAt.getTime() > staleThreshold) {
    await db
      .update(oauthAccessTokens)
      .set({ lastUsedAt: now })
      .where(eq(oauthAccessTokens.id, accessToken.id))
  }
  if (!row.grantLastUsedAt || now.getTime() - row.grantLastUsedAt.getTime() > staleThreshold) {
    await db
      .update(oauthGrants)
      .set({ lastUsedAt: now })
      .where(eq(oauthGrants.id, accessToken.grantId))
  }

  return {
    token,
    clientId: accessToken.clientId,
    scopes: scopesToArray(accessToken.scopes),
    expiresAt: Math.floor(accessToken.expiresAt.getTime() / 1000),
    resource: new URL(accessToken.resource),
    extra: {
      sub: accessToken.userId,
      grantId: accessToken.grantId,
    },
  }
}
