import {
  hasAvatarStyle,
  renderAvatar,
} from '../services/avatar.service.js'

export default async function avatarRoutes(app) {
  // ─── GET /api/avatars/:style/:seed.svg ────────────────────────────────────

  app.get('/:style/:seed.svg', {
    config: {
      rateLimit: {
        max: 300,
        timeWindow: '1 minute',
      },
    },
    schema: {
      tags: ['Avatars'],
      summary: 'Render a DiceBear avatar SVG',
      description: 'Public, deterministic avatar renderer. The cabinet and public profiles request avatars from here instead of a third-party host.',
      security: [],
      params: {
        type: 'object',
        required: ['style', 'seed'],
        properties: {
          style: {
            type: 'string',
            minLength: 1,
            maxLength: 50,
          },
          seed: {
            type: 'string',
            minLength: 1,
            maxLength: 255,
          },
        },
      },
      querystring: {
        type: 'object',
        properties: {
          flip: {
            type: 'string',
            maxLength: 5,
          },
          rotate: {
            type: 'string',
            maxLength: 16,
          },
          scale: {
            type: 'string',
            maxLength: 16,
          },
        },
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    const {
      style, seed
    } = request.params
    if (!hasAvatarStyle(style)) {
      return reply.status(404).send({
        error: 'NOT_FOUND',
        message: 'Avatar style not found',
      })
    }

    const {
      svg, etag
    } = renderAvatar({
      style,
      seed,
      options: request.query,
    })

    const headers = {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=604800',
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'ETag': etag,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
    }

    if (request.headers['if-none-match'] === etag) {
      return reply.code(304).headers(headers).send()
    }

    return reply.headers(headers).send(svg)
  })
}
