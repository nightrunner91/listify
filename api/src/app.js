import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import Fastify from 'fastify'

import { checkDbConnection } from './db/index.js'
import i18nPlugin from './plugins/i18n.js'
import activitiesRoutes from './routes/activities.js'
import authRoutes from './routes/auth.js'
import customListsRoutes from './routes/custom-lists.js'
import externalRoutes from './routes/external.js'
import importRoutes from './routes/import.js'
import publicRoutes from './routes/public.js'
import recordsRoutes from './routes/records.js'
import settingsRoutes from './routes/settings.js'
import userRoutes from './routes/users.js'

export async function buildApp() {
  const app = Fastify({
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

  await app.register(helmet, {contentSecurityPolicy: false, // frontend handles its own CSP
  })

  await app.register(cookie, {
    secret: process.env.COOKIE_SECRET,
    hook: 'onRequest',
  })

  const allowedOrigins = process.env.FRONTEND_ORIGINS
    ? process.env.FRONTEND_ORIGINS.split(',').map(o => o.trim())
    : ['http://localhost:5173', 'https://listify-me.up.railway.app']

  await app.register(cors, {
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })

  await app.register(rateLimit, {
    global: true,
    max: 200,
    timeWindow: '1 minute',
    errorResponseBuilder: (request, context) => ({
      error: 'RATE_LIMITED',
      message: request.t ? request.t('errors.RATE_LIMITED') : 'Too many requests, please try again later.',
    }),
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
            'REST API for Listify — a personal tracker for games, TV shows, anime, films, manga, books and music.',
            '',
            '**Authentication.** `POST /api/auth/login` returns `accessToken` and also sets an httpOnly `refreshToken` cookie. ' +
            'Send the access token as `Authorization: Bearer <token>`. When it expires (15 min), call `POST /api/auth/refresh` ' +
            '— the cookie is used automatically, or pass `refreshToken` in the body for cross-origin clients.',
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
            name: 'Records',
            description: 'Media records per category (games, films, books, …)' 
          },
          {
            name: 'Custom lists',
            description: 'User-created lists and the items inside them' 
          },
          {
            name: 'Settings',
            description: 'Per-user settings such as theme' 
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

  // ─── Routes ────────────────────────────────────────────────────────────────

  await app.register(authRoutes, { prefix: '/api/auth' })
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

  // ─── Global error handler ──────────────────────────────────────────────────

  app.setErrorHandler((error, request, reply) => {
    const statusCode = error.statusCode ?? 500

    // Fastify validation errors
    if (error.validation) {
      return reply.status(400).send({
        error: 'VALIDATION_ERROR',
        message: error.message,
      })
    }

    // Known application errors (thrown with statusCode)
    if (statusCode < 500) {
      return reply.status(statusCode).send({
        error: error.code ?? 'REQUEST_ERROR',
        message: error.message,
      })
    }

    // Unexpected server errors — log full trace, return generic message
    request.log.error(error)
    return reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: request.t ? request.t('errors.INTERNAL_ERROR') : 'Something went wrong.',
    })
  })

  // ─── 404 handler ──────────────────────────────────────────────────────────

  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({
      error: 'NOT_FOUND',
      message: `Route ${request.method} ${request.url} not found`,
    })
  })

  return app
}
