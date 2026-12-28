import {
  after,
  before,
  describe,
  test,
} from 'node:test'
import assert from 'node:assert'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.js'
import {
  oauthAccessTokens,
  oauthGrants,
  oauthRefreshTokens,
  users,
} from '../db/schema.js'
import {
  OAuthTokenError,
  computePkceChallenge,
  createAuthorizationCode,
  exchangeAuthorizationCode,
  generateAccessToken,
  generateAuthorizationCode,
  generateRefreshToken,
  hasScope,
  isValidCodeChallenge,
  isValidCodeVerifier,
  normalizeScopes,
  refreshOAuthTokens,
  requireScope,
  scopesToArray,
  sha256,
  verifyOAuthAccessToken,
  verifyPkce,
} from './oauth-token.service.js'

describe('oauth token helpers', () => {
  test('sha256 hashes deterministic value', () => {
    assert.strictEqual(
      sha256('abc'),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })

  test('generated tokens have expected prefixes and length', () => {
    const access = generateAccessToken()
    const refresh = generateRefreshToken()
    const code = generateAuthorizationCode()
    assert.ok(access.startsWith('lfy_oat_'))
    assert.ok(refresh.startsWith('lfy_rt_'))
    assert.ok(code.startsWith('lfy_ac_'))
    assert.ok(access.length > 40)
    assert.notStrictEqual(generateAccessToken(), access)
  })

  test('normalizeScopes enforces read and write rules', () => {
    assert.strictEqual(normalizeScopes(undefined), 'read write')
    assert.strictEqual(normalizeScopes(null), 'read write')
    assert.strictEqual(normalizeScopes(''), 'read write')
    assert.strictEqual(normalizeScopes('   '), 'read write')
    assert.strictEqual(normalizeScopes('read'), 'read')
    assert.strictEqual(normalizeScopes('read read'), 'read')
    assert.strictEqual(normalizeScopes('read write'), 'read write')
    assert.strictEqual(normalizeScopes('write  read'), 'read write')
    assert.strictEqual(normalizeScopes('write'), null)
    assert.strictEqual(normalizeScopes('admin'), null)
    assert.strictEqual(normalizeScopes('read admin'), null)
  })

  test('scope helpers', () => {
    assert.deepStrictEqual(scopesToArray('read write'), ['read', 'write'])
    assert.strictEqual(hasScope('read write', 'write'), true)
    assert.strictEqual(hasScope('read', 'write'), false)
    assert.throws(() => requireScope('read', 'write'), OAuthTokenError)
    assert.doesNotThrow(() => requireScope('read write', 'write'))
  })

  test('PKCE S256 matches the RFC 7636 example', () => {
    const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'
    const challenge = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'
    assert.strictEqual(isValidCodeVerifier(verifier), true)
    assert.strictEqual(isValidCodeChallenge(challenge), true)
    assert.strictEqual(computePkceChallenge(verifier), challenge)
    assert.strictEqual(verifyPkce(verifier, challenge), true)
    assert.strictEqual(verifyPkce(`${verifier}x`, challenge), false)
    assert.strictEqual(verifyPkce('too-short', challenge), false)
  })
})

describe('oauth token rotation and reuse detection', () => {
  let userId
  let clientId
  let grantId
  const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'
  const challenge = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'
  const redirectUri = 'https://claude.ai/callback'
  const resource = `${process.env.API_PUBLIC_URL?.replace(/\/+$/, '') || 'http://localhost:3001'}/mcp`

  before(async () => {
    clientId = `lfy_client_test_${Date.now()}`
    const [user] = await db
      .insert(users)
      .values({
        email: `oauth-token-test-${Date.now()}@example.com`,
        password: null 
      })
      .returning()
    userId = user.id
    const [grant] = await db
      .insert(oauthGrants)
      .values({
        userId,
        clientId,
        scopes: 'read write',
        resource,
      })
      .returning()
    grantId = grant.id
  })

  after(async () => {
    await db.delete(users).where(eq(users.id, userId))
  })

  async function issueTokens() {
    const { code } = await createAuthorizationCode({
      userId,
      clientId,
      redirectUri,
      scopes: 'read write',
      resource,
      codeChallenge: challenge,
    })
    return exchangeAuthorizationCode({
      code,
      clientId,
      redirectUri,
      codeVerifier: verifier,
      resource,
    })
  }

  test('exchanges a code once and stores only hashes', async () => {
    const tokens = await issueTokens()
    assert.ok(tokens.accessToken.startsWith('lfy_oat_'))
    assert.ok(tokens.refreshToken.startsWith('lfy_rt_'))
    assert.strictEqual(tokens.scope, 'read write')

    const rows = await db
      .select()
      .from(oauthAccessTokens)
      .where(eq(oauthAccessTokens.grantId, grantId))
    const rawMatches = rows.filter(row => row.tokenHash === tokens.accessToken)
    assert.strictEqual(rawMatches.length, 0)

    const authInfo = await verifyOAuthAccessToken(tokens.accessToken)
    assert.strictEqual(authInfo.clientId, clientId)
    assert.deepStrictEqual(authInfo.scopes, ['read', 'write'])
    assert.strictEqual(authInfo.extra.sub, userId)
    assert.strictEqual(authInfo.extra.grantId, grantId)
  })

  test('rotates refresh tokens and revokes the grant on reuse', async () => {
    const first = await issueTokens()
    const second = await refreshOAuthTokens({
      refreshToken: first.refreshToken,
      clientId,
      resource,
    })

    assert.notStrictEqual(second.refreshToken, first.refreshToken)
    assert.notStrictEqual(second.accessToken, first.accessToken)

    await assert.rejects(
      () => refreshOAuthTokens({
        refreshToken: first.refreshToken,
        clientId,
        resource,
      }),
      (error) => error instanceof OAuthTokenError && error.error === 'invalid_grant',
    )

    // Reuse detection revokes the whole grant, including the freshly issued pair.
    await assert.rejects(
      () => verifyOAuthAccessToken(second.accessToken),
      /revoked/i,
    )
    const [grant] = await db
      .select()
      .from(oauthGrants)
      .where(eq(oauthGrants.id, grantId))
    assert.ok(grant.revokedAt)
  })

  test('rejects an expired access token and expired refresh token', async () => {
    // This grant was revoked by the reuse test above; create a fresh one for
    // the expiry checks.
    const [grant] = await db
      .insert(oauthGrants)
      .values({
        userId,
        clientId: `${clientId}-expiry`,
        scopes: 'read',
        resource,
      })
      .returning()

    const { code } = await createAuthorizationCode({
      userId,
      clientId: grant.clientId,
      redirectUri,
      scopes: 'read',
      resource,
      codeChallenge: challenge,
    })
    const tokens = await exchangeAuthorizationCode({
      code,
      clientId: grant.clientId,
      redirectUri,
      codeVerifier: verifier,
      resource,
    })

    await db
      .update(oauthAccessTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(oauthAccessTokens.grantId, grant.id))
    await assert.rejects(() => verifyOAuthAccessToken(tokens.accessToken), /expired/i)

    await db
      .update(oauthRefreshTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(oauthRefreshTokens.grantId, grant.id))
    await assert.rejects(
      () => refreshOAuthTokens({
        refreshToken: tokens.refreshToken,
        clientId: grant.clientId,
        resource,
      }),
      (error) => error instanceof OAuthTokenError && error.error === 'invalid_grant',
    )
  })
})
