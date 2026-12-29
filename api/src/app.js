import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import formbody from '@fastify/formbody'
import helmet from '@fastify/helmet'
import multipart from '@fastify/multipart'
import rateLimit from '@fastify/rate-limit'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import Fastify from 'fastify'

import { ERROR_MESSAGES } from './config/errors.js'
import { validateOAuthConfig } from './config/oauth.js'
import {
  GLOBAL_RATE_LIMIT,
  parseTrustProxy,
  rateLimitKeyGenerator,
} from './config/rate-limit.js'
import { checkDbConnection } from './db/index.js'
import publicCorsPlugin from './plugins/public-cors.js'
import i18nPlugin from './plugins/i18n.js'
import mcpRoutes from './mcp/server.js'
import activitiesRoutes from './routes/activities.js'
import authRoutes from './routes/auth.js'
import avatarRoutes from './routes/avatars.js'
import customListsRoutes from './routes/custom-lists.js'
import externalRoutes from './routes/external.js'
import importRoutes from './routes/import.js'
import oauthRoutes from './routes/oauth.js'
import publicRoutes from './routes/public.js'
import recordsRoutes from './routes/records.js'
import settingsRoutes from './routes/settings.js'
import userRoutes from './routes/users.js'

export async function buildApp() {
  validateOAuthConfig()

  const app = Fastify({
    trustProxy: parseTrustProxy(),
    logger: {
      level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
      transport: process.env.NODE_ENV !== 'production'
        ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            ignore: 'pid,hostname'
          }
        }
        : undefined,
    },
  })

  // ─── Plugins ───────────────────────────────────────────────────────────────

  await app.register(i18nPlugin)

  // Frontend handles its own CSP.
  await app.register(helmet, { contentSecurityPolicy: false })

  await app.register(cookie, {
    secret: process.env.COOKIE_SECRET,
    hook: 'onRequest',
  })

  await app.register(formbody)

  // Public MCP/OAuth CORS is scoped to its own paths and must run before the
  // cabinet CORS hook so preflight for /mcp never gets cabinet credentials.
  await app.register(publicCorsPlugin)

  const allowedOrigins = process.env.FRONTEND_ORIGINS
    ? process.env.FRONTEND_ORIGINS.split(',').map(o => o.trim())
    : ['http://localhost:5173', 'https://listify-me.up.railway.app']

  await app.register(cors, {
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })

  await app.register(multipart, {
    limits: {
      fileSize: 10 * 1024 * 1024, // 10 MB ZIP cap for external imports
      files: 1,
      fields: 5,
    },
  })

  await app.register(rateLimit, {
    global: true,
    max: GLOBAL_RATE_LIMIT.max,
    timeWindow: GLOBAL_RATE_LIMIT.timeWindow,
    keyGenerator: rateLimitKeyGenerator,
    errorResponseBuilder: (request) => {
      const error = new Error(
        request.t ? request.t('errors.RATE_LIMITED') : 'Too many requests, please try again later.',
      )
      error.statusCode = 429
      error.code = 'RATE_LIMITED'
      error.expose = true
      return error
    },
  })

  // ─── OpenAPI / Swagger ─────────────────────────────────────────────────────

  // Enabled by default outside production. Override with SWAGGER_ENABLED=true|false.
  const swaggerEnabled = process.env.SWAGGER_ENABLED
    ? process.env.SWAGGER_ENABLED === 'true'
    : process.env.NODE_ENV !== 'production'

  if (swaggerEnabled) {
    await app.register(swagger, {
      transformObject: ({ openapiObject }) => {
        // Routes registered on '/' produce paths like '/api/records/' — drop the
        // trailing slash so the UI shows clean resource paths.
        if (openapiObject.paths) {
          openapiObject.paths = Object.fromEntries(
            Object.entries(openapiObject.paths).map(([path, item]) => [
              path.length > 1 ? path.replace(/\/+$/, '') : path,
              item,
            ])
          )
        }
        return openapiObject
      },
      openapi: {
        openapi: '3.0.3',
        info: {
          title: 'Listify API',
          description: [
            'REST API for Listify — a personal tracker for games, TV shows, films, anime, manga, books and music.',
            '',
            '**Authentication.** `POST /api/auth/login` returns `accessToken` and sets an httpOnly refresh cookie. ' +
            'Send the access token as `Authorization: Bearer <token>`. When it expires (15 min), call `POST /api/auth/refresh` ' +
            '— the refresh cookie is used automatically and rotated.',
            '',
            '**Errors.** Every error response has the shape `{ "error": "CODE", "message": "human readable text" }`.',
          ].join('\n'),
          version: '1.0.0',
        },
        servers: [
          {
            url: '/',
            description: 'Same host as the docs (use the Authorize button with an access token)' 
          },
        ],
        tags: [
          {
            name: 'Auth',
            description: 'Register, log in, refresh and revoke tokens, current user' 
          },
          {
            name: 'Avatars',
            description: 'Self-hosted deterministic avatar SVGs'
          },
          {
            name: 'Records',
            description: 'Media records per category (games, TV shows, films, anime, manga, books, music)' 
          },
          {
            name: 'Custom lists',
            description: 'User-created lists and the items inside them' 
          },
          {
            name: 'Settings',
            description: 'Per-user appearance settings: theme, language and reduced motion' 
          },
          {
            name: 'Activities',
            description: 'Activity feed, soft delete, restore and purge' 
          },
          {
            name: 'Users',
            description: 'Profile and handle management' 
          },
          {
            name: 'Import',
            description: 'Bulk import of records from an external export' 
          },
          {
            name: 'External',
            description: 'Server-side proxies to RAWG, TMDB, Google Books and others' 
          },
          {
            name: 'Public',
            description: 'Public directory and public profiles — no auth required' 
          },
          {
            name: 'OAuth',
            description: 'OAuth 2.1 authorization server and MCP resource server'
          },
          {
            name: 'System',
            description: 'Health and service metadata' 
          },
        ],
        components: {
          securitySchemes: {
            bearerAuth: {
              type: 'http',
              scheme: 'bearer',
              bearerFormat: 'JWT',
            },
            refreshCookie: {
              type: 'apiKey',
              in: 'cookie',
              name: 'listify_refresh',
            },
            uidCookie: {
              type: 'apiKey',
              in: 'cookie',
              name: 'listify_uid',
            },
          },
        },
        security: [{ bearerAuth: [] }],
      },
    })

    await app.register(swaggerUi, {
      routePrefix: '/api/docs',
      uiConfig: {
        docExpansion: 'list',
        deepLinking: true,
        persistAuthorization: true,
        operationsSorter: 'method',
        tagsSorter: 'alpha',
      },
    })

    app.log.info('📘 Swagger UI available at /api/docs')
  }

  // ─── Error handling (must be registered before routes so child contexts inherit it) ──

  app.setErrorHandler((error, request, reply) => {
    const statusCode = error.statusCode ?? 500

    // Fastify validation errors
    if (error.validation) {
      return reply.status(400).send({
        error: 'VALIDATION_ERROR',
        message: error.message,
      })
    }

    // Known application errors (thrown with statusCode). Errors explicitly
    // marked as `expose` may use 5xx status codes (e.g. upstream failures) and
    // are still returned with their application code instead of INTERNAL_ERROR.
    if (statusCode < 500 || error.expose === true) {
      const code = typeof error.code === 'string' && Object.hasOwn(ERROR_MESSAGES, error.code)
        ? error.code
        : 'REQUEST_ERROR'
      return reply.status(statusCode).send({
        error: code,
        message: error.message || ERROR_MESSAGES[code],
      })
    }

    // Unexpected server errors — log full trace, return generic message
    request.log.error(error)
    return reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: request.t ? request.t('errors.INTERNAL_ERROR') : ERROR_MESSAGES.INTERNAL_ERROR,
    })
  })

  // ─── 404 handler ──────────────────────────────────────────────────────────

  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({
      error: 'NOT_FOUND',
      message: `Route ${request.method} ${request.url} not found`,
    })
  })

  // ─── Routes ────────────────────────────────────────────────────────────────

  await app.register(authRoutes, { prefix: '/api/auth' })
  await app.register(avatarRoutes, { prefix: '/api/avatars' })
  await app.register(oauthRoutes)
  await app.register(mcpRoutes)
  await app.register(recordsRoutes, { prefix: '/api/records' })
  await app.register(customListsRoutes, { prefix: '/api/custom-lists' })
  await app.register(settingsRoutes, { prefix: '/api/settings' })
  await app.register(activitiesRoutes, { prefix: '/api/activities' })
  await app.register(userRoutes, { prefix: '/api/users' })
  await app.register(importRoutes, { prefix: '/api' })
  await app.register(externalRoutes, { prefix: '/api/external' })
  await app.register(publicRoutes, { prefix: '/api/public' })

  // ─── Health check ──────────────────────────────────────────────────────────

  app.get('/health', {
    schema: {
      tags: ['System'],
      summary: 'Health check',
      description: 'Pings the database and returns service status.',
      security: [],
      response: {
        200: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              example: 'ok' 
            },
            timestamp: {
              type: 'string',
              format: 'date-time' 
            },
          },
        },
      },
    },
  }, async () => {
    await checkDbConnection()
    return {
      status: 'ok',
      timestamp: new Date().toISOString()
    }
  })

  return app
}
