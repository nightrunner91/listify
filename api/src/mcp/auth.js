import {
  bearerAuthChallengeResponse,
  verifyBearerToken,
} from '@modelcontextprotocol/server'
import {
  getMcpResource,
  getProtectedResourceMetadataUrl,
} from '../config/oauth.js'
import { verifyOAuthAccessToken } from '../services/oauth-token.service.js'

export const oauthTokenVerifier = {verifyAccessToken: verifyOAuthAccessToken,}

export function getMcpAuthOptions() {
  return {
    verifier: oauthTokenVerifier,
    requiredScopes: [],
    resourceMetadataUrl: getProtectedResourceMetadataUrl(),
    expectedResource: new URL(getMcpResource()),
  }
}

/**
 * Validates the Authorization header for an incoming MCP request.
 * Returns `{ authInfo }` on success or `{ response }` with a ready-to-send
 * web Response carrying the 401 WWW-Authenticate challenge.
 */
export async function authenticateMcpRequest(request) {
  try {
    const authInfo = await verifyBearerToken(
      request.headers.authorization,
      getMcpAuthOptions(),
    )
    return { authInfo }
  } catch (error) {
    const response = bearerAuthChallengeResponse(error, {
      resourceMetadataUrl: getProtectedResourceMetadataUrl(),
      requiredScopes: ['read', 'write'],
    })
    return { response }
  }
}
