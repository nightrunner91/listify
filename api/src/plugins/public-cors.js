import fp from 'fastify-plugin'
import { getMcpAllowedOrigins } from '../config/oauth.js'

const PUBLIC_EXACT_PATHS = new Set([
  '/mcp',
  '/.well-known/oauth-protected-resource',
  '/.well-known/oauth-protected-resource/mcp',
  '/.well-known/oauth-authorization-server',
  '/api/oauth/authorize',
  '/api/oauth/token',
  '/api/oauth/revoke',
  '/api/oauth/register',
])

const ALLOWED_METHODS = 'GET, POST, DELETE, OPTIONS'
const ALLOWED_HEADERS = [
  'Authorization',
  'Content-Type',
  'Accept',
  'MCP-Protocol-Version',
  'MCP-Session-Id',
  'Last-Event-ID',
].join(', ')
const EXPOSED_HEADERS = [
  'WWW-Authenticate',
  'MCP-Protocol-Version',
  'MCP-Session-Id',
].join(', ')
const MAX_AGE = '600'

export function getPublicPath(url) {
  if (typeof url !== 'string') return ''
  const path = url.split('?')[0]
  return path.length > 1 ? path.replace(/\/+$/, '') : path
}

export function isPublicCorsPath(url) {
  return PUBLIC_EXACT_PATHS.has(getPublicPath(url))
}

function appendVary(reply, value) {
  const current = reply.raw.getHeader('vary')
  if (!current) {
    reply.raw.setHeader('Vary', value)
    return
  }
  const existing = String(current)
    .split(',')
    .map(item => item.trim().toLowerCase())
  if (!existing.includes(value.toLowerCase())) {
    reply.raw.setHeader('Vary', `${current}, ${value}`)
  }
}

function setPublicCorsHeaders(request, reply) {
  const allowed = getMcpAllowedOrigins()
  const origin = request.headers.origin

  let originAllowed = true
  reply.raw.removeHeader('Access-Control-Allow-Credentials')

  if (allowed === '*') {
    reply.raw.setHeader('Access-Control-Allow-Origin', '*')
  } else {
    appendVary(reply, 'Origin')
    if (origin && allowed.includes(origin)) {
      reply.raw.setHeader('Access-Control-Allow-Origin', origin)
    } else if (origin) {
      originAllowed = false
      reply.raw.removeHeader('Access-Control-Allow-Origin')
    } else {
      // Server-to-server requests without an Origin header are allowed.
      reply.raw.removeHeader('Access-Control-Allow-Origin')
    }
  }

  reply.raw.setHeader('Access-Control-Allow-Methods', ALLOWED_METHODS)
  reply.raw.setHeader('Access-Control-Allow-Headers', ALLOWED_HEADERS)
  reply.raw.setHeader('Access-Control-Expose-Headers', EXPOSED_HEADERS)
  reply.raw.setHeader('Access-Control-Max-Age', MAX_AGE)

  return originAllowed
}

async function publicCorsPlugin(app) {
  app.addHook('onRequest', async (request, reply) => {
    if (!isPublicCorsPath(request.url)) return

    const originAllowed = setPublicCorsHeaders(request, reply)

    if (!originAllowed && getPublicPath(request.url) === '/mcp') {
      reply.code(403).send({
        error: 'FORBIDDEN_ORIGIN',
        message: 'Origin is not allowed',
      })
      return reply
    }

    if (request.method === 'OPTIONS') {
      reply.raw.setHeader('Content-Length', '0')
      reply.code(204).send()
      return reply
    }
  })

  app.addHook('onSend', async (request, reply, payload) => {
    if (!isPublicCorsPath(request.url)) return payload
    // Re-assert the public headers in case another handler touched them.
    setPublicCorsHeaders(request, reply)
    return payload
  })
}

export default fp(publicCorsPlugin, {
  name: 'public-cors',
  fastify: '5.x',
})
