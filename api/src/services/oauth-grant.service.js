import { randomBytes } from 'node:crypto'
import {
  and,
  desc,
  eq,
  isNull,
} from 'drizzle-orm'
import { db } from '../db/index.js'
import {
  oauthAuthorizationRequests,
  oauthClients,
  oauthGrants,
} from '../db/schema.js'
import {
  AUTHORIZATION_REQUEST_TTL_MS,
  createAuthorizationCode,
  revokeTokensForGrant,
  scopesToArray,
} from './oauth-token.service.js'
import { getApiPublicUrl } from '../config/oauth.js'

function consentError(code, statusCode, message) {
  const error = new Error(message)
  error.code = code
  error.statusCode = statusCode
  return error
}

export function createAuthorizationRequest({
  clientId,
  redirectUri,
  state,
  scopes,
  resource,
  codeChallenge,
  codeChallengeMethod = 'S256',
}) {
  const requestId = randomBytes(32).toString('base64url')

  return db
    .insert(oauthAuthorizationRequests)
    .values({
      requestId,
      clientId,
      redirectUri,
      state,
      scopes,
      resource,
      codeChallenge,
      codeChallengeMethod,
      status: 'pending',
      expiresAt: new Date(Date.now() + AUTHORIZATION_REQUEST_TTL_MS),
    })
    .returning()
    .then(([row]) => row)
}

export async function getConsentRequest(requestId) {
  if (!requestId || typeof requestId !== 'string') {
    throw consentError('CONSENT_NOT_FOUND', 404, 'Consent request not found')
  }

  const [row] = await db
    .select()
    .from(oauthAuthorizationRequests)
    .where(eq(oauthAuthorizationRequests.requestId, requestId))
    .limit(1)

  if (!row) {
    throw consentError('CONSENT_NOT_FOUND', 404, 'Consent request not found')
  }
  if (row.status !== 'pending' || row.expiresAt <= new Date()) {
    throw consentError('CONSENT_EXPIRED', 410, 'Consent request is expired or has already been processed')
  }

  const [client] = await db
    .select({ name: oauthClients.name })
    .from(oauthClients)
    .where(eq(oauthClients.clientId, row.clientId))
    .limit(1)

  let redirectHost = row.redirectUri
  try {
    redirectHost = new URL(row.redirectUri).host
  } catch {
    // Keep the raw value if it is somehow not a valid URL.
  }

  return {
    requestId: row.requestId,
    clientId: row.clientId,
    clientName: client?.name || row.clientId,
    scopes: scopesToArray(row.scopes),
    redirectUri: redirectHost,
    resource: row.resource,
    expiresAt: row.expiresAt,
  }
}

function buildRedirectUrl(redirectUri, params) {
  const url = new URL(redirectUri)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value))
    }
  }
  return url.toString()
}

export async function processConsent(requestId, userId, decision) {
  if (decision !== 'approve' && decision !== 'deny') {
    throw consentError('VALIDATION_ERROR', 400, 'decision must be "approve" or "deny"')
  }
  if (!requestId || typeof requestId !== 'string') {
    throw consentError('CONSENT_NOT_FOUND', 404, 'Consent request not found')
  }

  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(oauthAuthorizationRequests)
      .where(eq(oauthAuthorizationRequests.requestId, requestId))
      .for('update')
      .limit(1)

    if (!row) {
      throw consentError('CONSENT_NOT_FOUND', 404, 'Consent request not found')
    }
    if (row.status !== 'pending') {
      throw consentError('CONSENT_ALREADY_PROCESSED', 409, 'Consent request has already been processed')
    }
    if (row.expiresAt <= new Date()) {
      throw consentError('CONSENT_EXPIRED', 410, 'Consent request is expired or has already been processed')
    }

    const issuer = getApiPublicUrl()
    const baseParams = {
      state: row.state,
      iss: issuer,
    }

    if (decision === 'deny') {
      await tx
        .update(oauthAuthorizationRequests)
        .set({
          status: 'denied',
          userId 
        })
        .where(eq(oauthAuthorizationRequests.id, row.id))

      return {
        redirectUrl: buildRedirectUrl(row.redirectUri, {
          error: 'access_denied',
          ...baseParams,
        }),
      }
    }

    await tx
      .update(oauthAuthorizationRequests)
      .set({
        status: 'approved',
        userId 
      })
      .where(eq(oauthAuthorizationRequests.id, row.id))

    const [existingGrant] = await tx
      .select()
      .from(oauthGrants)
      .where(and(
        eq(oauthGrants.userId, userId),
        eq(oauthGrants.clientId, row.clientId),
        eq(oauthGrants.resource, row.resource),
        isNull(oauthGrants.revokedAt),
      ))
      .for('update')
      .limit(1)

    let grant
    if (existingGrant) {
      grant = existingGrant
      if (existingGrant.scopes !== row.scopes) {
        const [updated] = await tx
          .update(oauthGrants)
          .set({ scopes: row.scopes })
          .where(eq(oauthGrants.id, existingGrant.id))
          .returning()
        grant = updated
        // Narrowed or changed permissions take effect immediately.
        await revokeTokensForGrant(existingGrant.id, tx)
      }
    } else {
      const [created] = await tx
        .insert(oauthGrants)
        .values({
          userId,
          clientId: row.clientId,
          scopes: row.scopes,
          resource: row.resource,
        })
        .returning()
      grant = created
    }

    const { code } = await createAuthorizationCode({
      userId,
      clientId: grant.clientId,
      redirectUri: row.redirectUri,
      scopes: row.scopes,
      resource: row.resource,
      codeChallenge: row.codeChallenge,
    }, tx)

    return {
      redirectUrl: buildRedirectUrl(row.redirectUri, {
        code,
        ...baseParams,
      }),
    }
  })
}

export async function listUserGrants(userId) {
  const rows = await db
    .select({
      id: oauthGrants.id,
      clientId: oauthGrants.clientId,
      clientName: oauthClients.name,
      scopes: oauthGrants.scopes,
      createdAt: oauthGrants.createdAt,
      lastUsedAt: oauthGrants.lastUsedAt,
    })
    .from(oauthGrants)
    .leftJoin(oauthClients, eq(oauthGrants.clientId, oauthClients.clientId))
    .where(and(
      eq(oauthGrants.userId, userId),
      isNull(oauthGrants.revokedAt),
    ))
    .orderBy(desc(oauthGrants.createdAt))

  return rows.map(row => ({
    id: row.id,
    clientId: row.clientId,
    clientName: row.clientName || row.clientId,
    scopes: scopesToArray(row.scopes),
    createdAt: row.createdAt,
    lastUsedAt: row.lastUsedAt,
  }))
}

export async function revokeUserGrant(userId, grantId) {
  await db.transaction(async (tx) => {
    const [revoked] = await tx
      .update(oauthGrants)
      .set({ revokedAt: new Date() })
      .where(and(
        eq(oauthGrants.id, grantId),
        eq(oauthGrants.userId, userId),
        isNull(oauthGrants.revokedAt),
      ))
      .returning()

    if (!revoked) {
      const error = new Error('Grant not found')
      error.statusCode = 404
      error.code = 'NOT_FOUND'
      throw error
    }

    await revokeTokensForGrant(revoked.id, tx)
  })
}
