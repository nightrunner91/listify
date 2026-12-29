import { authenticate } from '../middleware/authenticate.js'
import {
  getApiPublicUrl,
  getFrontendUrl,
  getMcpResource,
} from '../config/oauth.js'
import {
  isAllowedRedirectUri,
  isRedirectUriRegistered,
  findStoredClient,
  OAuthClientError,
  registerDcrClient,
  resolveClient,
} from '../services/oauth-client.service.js'
import {
  createAuthorizationRequest,
  getConsentRequest,
  listUserGrants,
  processConsent,
  revokeUserGrant,
} from '../services/oauth-grant.service.js'
import {
  exchangeAuthorizationCode,
  isValidCodeChallenge,
  normalizeScopes,
  OAuthTokenError,
  refreshOAuthTokens,
  revokeOAuthToken,
} from '../services/oauth-token.service.js'

const PUBLIC_ROUTE_CONFIG = { cors: false }

function sendOAuthError(reply, statusCode, error, description) {
  reply.header('Cache-Control', 'no-store')
  reply.header('Pragma', 'no-cache')
  const body = { error }
  if (description) body.error_description = description
  return reply.status(statusCode).send(body)
}

function redirectWithError(reply, redirectUri, error, description, state) {
  const url = new URL(redirectUri)
  url.searchParams.set('error', error)
  if (description) url.searchParams.set('error_description', description)
  if (typeof state === 'string' && state.length > 0) url.searchParams.set('state', state)
  url.searchParams.set('iss', getApiPublicUrl())
  return reply.redirect(url.toString())
}

export default async function oauthRoutes(app) {
  // ─── Discovery: RFC 9728 protected resource metadata ─────────────────────

  const protectedResourceMetadata = async () => ({
    resource: getMcpResource(),
    authorization_servers: [getApiPublicUrl()],
    scopes_supported: ['read', 'write'],
    bearer_methods_supported: ['header'],
  })

  const protectedResourceRoute = {
    config: PUBLIC_ROUTE_CONFIG,
    schema: {
      tags: ['OAuth'],
      summary: 'MCP protected resource metadata (RFC 9728)',
      security: [],
    },
  }

  app.get('/.well-known/oauth-protected-resource', protectedResourceRoute, protectedResourceMetadata)
  app.get('/.well-known/oauth-protected-resource/mcp', protectedResourceRoute, protectedResourceMetadata)

  // ─── Discovery: RFC 8414 authorization server metadata ───────────────────

  app.get('/.well-known/oauth-authorization-server', {
    config: PUBLIC_ROUTE_CONFIG,
    schema: {
      tags: ['OAuth'],
      summary: 'OAuth authorization server metadata (RFC 8414)',
      security: [],
    },
  }, async () => {
    const issuer = getApiPublicUrl()
    return {
      issuer,
      authorization_endpoint: `${issuer}/api/oauth/authorize`,
      token_endpoint: `${issuer}/api/oauth/token`,
      registration_endpoint: `${issuer}/api/oauth/register`,
      revocation_endpoint: `${issuer}/api/oauth/revoke`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['read', 'write'],
      client_id_metadata_document_supported: true,
      authorization_response_iss_parameter_supported: true,
    }
  })

  // ─── GET /api/oauth/authorize ─────────────────────────────────────────────

  app.get('/api/oauth/authorize', {
    config: {
      cors: false,
      rateLimit: {
        max: 60,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['OAuth'],
      summary: 'Start OAuth authorization (browser redirect)',
      security: [],
    },
  }, async (request, reply) => {
    const query = request.query ?? {}
    const {
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: responseType,
      code_challenge: codeChallenge,
      code_challenge_method: codeChallengeMethod,
      scope,
      state,
      resource,
    } = query

    if (typeof clientId !== 'string' || !clientId) {
      return sendOAuthError(reply, 400, 'invalid_client', 'client_id is required')
    }

    let client
    try {
      client = await resolveClient(clientId)
    } catch (error) {
      if (error instanceof OAuthClientError) {
        return sendOAuthError(reply, 400, 'invalid_client', error.description || 'Unknown client')
      }
      throw error
    }

    if (
      typeof redirectUri !== 'string' ||
      !isAllowedRedirectUri(redirectUri) ||
      !isRedirectUriRegistered(redirectUri, client.redirectUris)
    ) {
      return sendOAuthError(reply, 400, 'invalid_request', 'redirect_uri is not registered for this client')
    }

    if (responseType !== 'code') {
      return redirectWithError(reply, redirectUri, 'unsupported_response_type', 'response_type must be code', state)
    }

    if (codeChallengeMethod !== 'S256') {
      return redirectWithError(reply, redirectUri, 'invalid_request', 'code_challenge_method must be S256', state)
    }

    if (!isValidCodeChallenge(codeChallenge)) {
      return redirectWithError(reply, redirectUri, 'invalid_request', 'Invalid code_challenge', state)
    }

    if (typeof resource !== 'string' || resource !== getMcpResource()) {
      return redirectWithError(reply, redirectUri, 'invalid_target', 'resource must match this MCP server', state)
    }

    if (state !== undefined && (typeof state !== 'string' || state.length > 1000)) {
      return redirectWithError(reply, redirectUri, 'invalid_request', 'Invalid state', undefined)
    }

    const scopes = normalizeScopes(scope)
    if (!scopes) {
      return redirectWithError(reply, redirectUri, 'invalid_scope', 'scope must be "read" or "read write"', state)
    }

    const row = await createAuthorizationRequest({
      clientId,
      redirectUri,
      state: typeof state === 'string' ? state : null,
      scopes,
      resource,
      codeChallenge,
      codeChallengeMethod,
    })

    const consentUrl = `${getFrontendUrl()}/#/oauth/consent?request_id=${encodeURIComponent(row.requestId)}`
    return reply.redirect(consentUrl)
  })

  // ─── Consent API (JWT only) ───────────────────────────────────────────────

  app.get('/api/oauth/consent/:requestId', {
    preHandler: authenticate,
    schema: {
      tags: ['OAuth'],
      summary: 'Get OAuth consent request details',
    },
  }, async (request) => {
    return getConsentRequest(request.params.requestId)
  })

  app.post('/api/oauth/consent/:requestId', {
    preHandler: authenticate,
    schema: {
      tags: ['OAuth'],
      summary: 'Approve or deny an OAuth consent request',
      body: {
        type: 'object',
        required: ['decision'],
        properties: {
          decision: {
            type: 'string',
            enum: ['approve', 'deny'] 
          },
        },
        additionalProperties: false,
      },
    },
  }, async (request) => {
    return processConsent(request.params.requestId, request.user.id, request.body?.decision)
  })

  // ─── POST /api/oauth/token ────────────────────────────────────────────────

  app.post('/api/oauth/token', {
    config: {
      cors: false,
      rateLimit: {
        max: 60,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['OAuth'],
      summary: 'Exchange authorization code or refresh token',
      security: [],
    },
  }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store')
    reply.header('Pragma', 'no-cache')

    const body = request.body && typeof request.body === 'object' ? request.body : {}
    const grantType = body.grant_type

    if (!grantType) {
      return sendOAuthError(reply, 400, 'invalid_request', 'grant_type is required')
    }

    if (grantType !== 'authorization_code' && grantType !== 'refresh_token') {
      return sendOAuthError(reply, 400, 'unsupported_grant_type', 'Unsupported grant_type')
    }

    if (typeof body.client_id !== 'string' || !body.client_id) {
      return sendOAuthError(reply, 400, 'invalid_request', 'client_id is required')
    }

    const client = await findStoredClient(body.client_id)
    if (!client) {
      return sendOAuthError(reply, 400, 'invalid_client', 'Unknown client')
    }

    try {
      let tokens
      if (grantType === 'authorization_code') {
        tokens = await exchangeAuthorizationCode({
          code: body.code,
          clientId: body.client_id,
          redirectUri: body.redirect_uri,
          codeVerifier: body.code_verifier,
          resource: body.resource,
        })
      } else {
        tokens = await refreshOAuthTokens({
          refreshToken: body.refresh_token,
          clientId: body.client_id,
          resource: body.resource,
        })
      }

      return reply.send({
        access_token: tokens.accessToken,
        token_type: 'Bearer',
        expires_in: tokens.expiresIn,
        refresh_token: tokens.refreshToken,
        scope: tokens.scope,
      })
    } catch (error) {
      if (error instanceof OAuthTokenError) {
        return sendOAuthError(reply, 400, error.error, error.description)
      }
      throw error
    }
  })

  // ─── POST /api/oauth/revoke ───────────────────────────────────────────────

  app.post('/api/oauth/revoke', {
    config: {
      cors: false,
      rateLimit: {
        max: 30,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['OAuth'],
      summary: 'Revoke an access or refresh token (RFC 7009)',
      security: [],
    },
  }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store')
    reply.header('Pragma', 'no-cache')

    const body = request.body && typeof request.body === 'object' ? request.body : {}
    try {
      await revokeOAuthToken({
        token: typeof body.token === 'string' ? body.token : '',
        clientId: typeof body.client_id === 'string' ? body.client_id : undefined,
      })
    } catch (error) {
      // RFC 7009: revocation responses do not reveal whether the token existed.
      request.log.warn({ err: error }, 'OAuth token revocation failed')
    }

    return reply.status(200).send()
  })

  // ─── POST /api/oauth/register (DCR, RFC 7591) ─────────────────────────────

  app.post('/api/oauth/register', {
    config: {
      cors: false,
      rateLimit: {
        max: 10,
        timeWindow: '1 hour',
      },
    },
    schema: {
      tags: ['OAuth'],
      summary: 'Register a public OAuth client (RFC 7591)',
      security: [],
    },
  }, async (request, reply) => {
    try {
      const client = await registerDcrClient(request.body)
      return reply.status(201).send(client)
    } catch (error) {
      if (error instanceof OAuthClientError) {
        reply.header('Cache-Control', 'no-store')
        return reply.status(400).send({
          error: error.error,
          error_description: error.description,
        })
      }
      throw error
    }
  })

  // ─── Grants management (JWT only) ─────────────────────────────────────────

  app.get('/api/oauth/grants', {
    preHandler: authenticate,
    schema: {
      tags: ['OAuth'],
      summary: 'List active OAuth grants for the current user',
    },
  }, async (request) => {
    return listUserGrants(request.user.id)
  })

  app.delete('/api/oauth/grants/:id', {
    preHandler: authenticate,
    schema: {
      tags: ['OAuth'],
      summary: 'Revoke an OAuth grant',
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: {
            type: 'string',
            format: 'uuid' 
          },
        },
      },
    },
  }, async (request, reply) => {
    await revokeUserGrant(request.user.id, request.params.id)
    return reply.status(204).send()
  })
}
