import {
  createMcpHandler,
  McpServer,
} from '@modelcontextprotocol/server'
import { toNodeHandler } from '@modelcontextprotocol/node'
import { authenticateMcpRequest } from './auth.js'
import { registerTools } from './tools.js'

function createListifyMcpServer(ctx) {
  const userId = ctx?.authInfo?.extra?.sub
  if (!userId) {
    throw new Error('MCP request is missing authenticated user')
  }

  const server = new McpServer({
    name: 'listify',
    version: '1.0.0',
  })

  registerTools(server, { userId })
  return server
}

function sendWebResponse(reply, response) {
  reply.code(response.status)
  response.headers.forEach((value, key) => {
    reply.header(key, value)
  })
  return response.text().then(text => reply.send(text))
}

export default async function mcpRoutes(app) {
  const handler = createMcpHandler(ctx => createListifyMcpServer(ctx))
  const nodeHandler = toNodeHandler(handler, {onerror: error => app.log.error({ err: error }, 'MCP handler error'),})
  app.addHook('onClose', async () => {
    await handler.close?.()
  })

  app.all('/mcp', {
    config: { cors: false },
    schema: {
      tags: ['OAuth'],
      summary: 'MCP Streamable HTTP endpoint',
      security: [],
    },
  }, async (request, reply) => {
    const {
      authInfo, response 
    } = await authenticateMcpRequest(request)
    if (response) {
      return sendWebResponse(reply, response)
    }

    request.raw.auth = authInfo
    reply.hijack()
    await nodeHandler(request.raw, reply.raw, request.body)
  })
}
