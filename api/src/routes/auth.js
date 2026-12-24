import {
  createUser,
  verifyCredentials,
  signAccessToken,
  signRefreshToken,
  rotateRefreshToken,
  getUserById,
  deleteUserRefreshTokens
} from '../services/auth.service.js'
import { authenticate } from '../middleware/authenticate.js'
import {
  isGoogleOAuthConfigured,
  generateOAuthState,
  buildGoogleAuthUrl,
  getGoogleRedirectUri,
  exchangeGoogleCode,
  findOrCreateGoogleUser,
  createOAuthCode,
  consumeOAuthCode,
  buildFrontendRedirect,
  OAUTH_STATE_COOKIE,
} from '../services/google.service.js'
import { createCaptcha } from '../services/captcha.service.js'
import { timingSafeEqual } from 'node:crypto'

const COOKIE_NAME = 'listify_refresh'
const UID_COOKIE_NAME = 'listify_uid'
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000

function getOAuthStateCookieOpts() {
  const isDev = process.env.NODE_ENV !== 'production'
  return {
    httpOnly: true,
    secure: !isDev,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: 10 * 60,
  }
}

function getCookieOpts() {
  const isDev = process.env.NODE_ENV !== 'production'
  return {
    httpOnly: true,
    secure: !isDev,
    sameSite: isDev ? 'lax' : 'none',
    path: '/',
    maxAge: ONE_YEAR_MS / 1000,
    expires: new Date(Date.now() + ONE_YEAR_MS),
  }
}

function getUidCookieOpts() {
  const isDev = process.env.NODE_ENV !== 'production'
  return {
    path: '/',
    secure: !isDev,
    sameSite: isDev ? 'lax' : 'none',
    httpOnly: true,
    maxAge: ONE_YEAR_MS / 1000,
    expires: new Date(Date.now() + ONE_YEAR_MS),
  }
}

function setRefreshCookie(reply, token) {
  reply.setCookie(COOKIE_NAME, token, getCookieOpts())
}

function clearRefreshCookie(reply) {
  reply.clearCookie(COOKIE_NAME, getCookieOpts())
}

export default async function authRoutes(app) {
  const captcha = await createCaptcha()

  // ─── GET /api/auth/captcha/challenge ──────────────────────────────────────

  app.get('/captcha/challenge', {
    config: {
      rateLimit: {
        max: 60,
        timeWindow: '1 minute',
      },
    },
    schema: {
      tags: ['Auth'],
      summary: 'Get a registration captcha challenge',
      description: 'Returns a self-hosted ALTCHA proof-of-work challenge. Available only when ALTCHA_HMAC_SECRET is configured.',
      security: [],
    },
  }, async (request, reply) => {
    if (!captcha) {
      return reply.status(404).send({
        error: 'CAPTCHA_NOT_CONFIGURED',
        message: 'Captcha is not configured',
      })
    }
    return captcha.challengeHandler(request, reply)
  })

  // ─── POST /api/auth/register ──────────────────────────────────────────────

  app.post('/register', {
    preHandler: captcha ? captcha.middleware : undefined,
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '1 hour' 
      },
    },
    schema: {
      tags: ['Auth'],
      summary: 'Register a new user',
      description: 'Creates an account, returns an access token and sets the refresh cookie. When ALTCHA_HMAC_SECRET is configured, the `altcha` proof-of-work payload is required.',
      security: [],
      body: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email:    {
            type: 'string',
            format: 'email',
            maxLength: 255 
          },
          password: {
            type: 'string',
            minLength: 8,
            maxLength: 128 
          },
          altcha: {
            type: 'string',
            maxLength: 8192,
          },
          website: {
            type: 'string',
            maxLength: 255,
          },
        },
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    const {
      email, password, altcha, website
    } = request.body

    if (website) {
      request.log.warn('Registration rejected: honeypot field filled')
      return reply.status(400).send({
        error: 'REGISTRATION_REJECTED',
        message: request.t('errors.REGISTRATION_REJECTED'),
      })
    }

    if (captcha) {
      if (!altcha) {
        return reply.status(400).send({
          error: 'CAPTCHA_REQUIRED',
          message: request.t('errors.CAPTCHA_REQUIRED'),
        })
      }
      if (!request.altcha?.verification?.verified) {
        request.log.warn({ reason: request.altcha?.error }, 'Registration captcha failed')
        return reply.status(400).send({
          error: 'CAPTCHA_INVALID',
          message: request.t('errors.CAPTCHA_INVALID'),
        })
      }
    }

    const user = await createUser(email.toLowerCase().trim(), password)
    const accessToken = await signAccessToken(user.id)
    const refreshToken = await signRefreshToken(user.id)
    setRefreshCookie(reply, refreshToken)
    reply.setCookie(UID_COOKIE_NAME, String(user.id), getUidCookieOpts())
    return reply.status(201).send({
      user,
      accessToken,
      refreshToken,
    })
  })

  // ─── POST /api/auth/login ─────────────────────────────────────────────────

  app.post('/login', {
    config: {
      rateLimit: {
        max: 20,
        timeWindow: '15 minutes' 
      },
    },
    schema: {
      tags: ['Auth'],
      summary: 'Log in',
      description: 'Verifies credentials, returns an access token and sets the refresh cookie.',
      security: [],
      body: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email:    {
            type: 'string',
            format: 'email',
            maxLength: 255 
          },
          password: {
            type: 'string',
            minLength: 1,
            maxLength: 128 
          },
        },
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    const {
      email, password 
    } = request.body
    const user = await verifyCredentials(email.toLowerCase().trim(), password)
    await deleteUserRefreshTokens(user.id)
    const accessToken = await signAccessToken(user.id)
    const refreshToken = await signRefreshToken(user.id)
    setRefreshCookie(reply, refreshToken)
    reply.setCookie(UID_COOKIE_NAME, String(user.id), getUidCookieOpts())
    return reply.send({
      user,
      accessToken,
      refreshToken,
    })
  })

  // ─── GET /api/auth/providers ─────────────────────────────────────────────

  app.get('/providers', {
    schema: {
      tags: ['Auth'],
      summary: 'Available auth features',
      description: 'Tells the frontend which external sign-in providers and registration protections are configured.',
      security: [],
    },
  }, async (request, reply) => {
    return reply.send({
      google: isGoogleOAuthConfigured(),
      captcha: Boolean(captcha),
    })
  })

  // ─── GET /api/auth/google ────────────────────────────────────────────────

  app.get('/google', {
    config: {
      rateLimit: {
        max: 30,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['Auth'],
      summary: 'Start Google sign-in',
      description: 'Redirects the browser to Google OAuth consent screen. Sets a short-lived state cookie for CSRF protection.',
      security: [],
    },
  }, async (request, reply) => {
    if (!isGoogleOAuthConfigured()) {
      return reply.status(503).send({
        error: 'OAUTH_NOT_CONFIGURED',
        message: 'Google sign-in is not configured',
      })
    }

    const state = generateOAuthState()
    reply.setCookie(OAUTH_STATE_COOKIE, state, getOAuthStateCookieOpts())

    const redirectUri = getGoogleRedirectUri(request)
    return reply.redirect(buildGoogleAuthUrl({
      state,
      redirectUri 
    }))
  })

  // ─── GET /api/auth/google/callback ───────────────────────────────────────

  app.get('/google/callback', {
    schema: {
      tags: ['Auth'],
      summary: 'Google OAuth callback',
      description: 'Validates state, exchanges the Google code, links or creates the user and redirects to the frontend with a one-time code.',
      security: [],
    },
  }, async (request, reply) => {
    try {
      const {
        state, code, error 
      } = request.query ?? {}
      const cookieState = request.cookies[OAUTH_STATE_COOKIE]
      reply.clearCookie(OAUTH_STATE_COOKIE, getOAuthStateCookieOpts())

      if (error) {
        throw Object.assign(new Error(`Google OAuth error: ${error}`), {code: error === 'access_denied' ? 'OAUTH_CANCELLED' : 'OAUTH_FAILED',})
      }

      if (
        typeof state !== 'string' ||
        typeof cookieState !== 'string' ||
        state.length !== cookieState.length ||
        !timingSafeEqual(Buffer.from(state), Buffer.from(cookieState))
      ) {
        throw Object.assign(new Error('Invalid OAuth state'), { code: 'INVALID_OAUTH_STATE' })
      }

      if (typeof code !== 'string' || !code) {
        throw Object.assign(new Error('Missing OAuth code'), { code: 'OAUTH_FAILED' })
      }

      const profile = await exchangeGoogleCode({
        code,
        redirectUri: getGoogleRedirectUri(request),
      })
      const user = await findOrCreateGoogleUser(profile)
      const exchangeCode = await createOAuthCode(user.id)

      return reply.redirect(
        buildFrontendRedirect(`/auth/google/callback?code=${encodeURIComponent(exchangeCode)}`)
      )
    } catch (err) {
      request.log.warn({ err }, 'Google OAuth callback failed')
      const code = err.code && /^[A-Z_]+$/.test(err.code) ? err.code : 'OAUTH_FAILED'
      return reply.redirect(buildFrontendRedirect(`/login?oauthError=${code}`))
    }
  })

  // ─── POST /api/auth/google/exchange ──────────────────────────────────────

  app.post('/google/exchange', {
    config: {
      rateLimit: {
        max: 30,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['Auth'],
      summary: 'Exchange one-time OAuth code for tokens',
      description: 'Consumes the one-time code from the OAuth redirect and returns an access token, a refresh token and sets auth cookies.',
      security: [],
      body: {
        type: 'object',
        required: ['code'],
        properties: {
          code: {
            type: 'string',
            minLength: 1,
            maxLength: 256 
          },
        },
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    const userId = await consumeOAuthCode(request.body.code)
    if (!userId) {
      return reply.status(401).send({
        error: 'INVALID_OAUTH_CODE',
        message: 'Sign-in code is invalid or expired',
      })
    }

    const user = await getUserById(userId)
    if (!user) {
      return reply.status(401).send({
        error: 'INVALID_OAUTH_CODE',
        message: 'Sign-in code is invalid or expired',
      })
    }

    await deleteUserRefreshTokens(user.id)
    const accessToken = await signAccessToken(user.id)
    const refreshToken = await signRefreshToken(user.id)
    setRefreshCookie(reply, refreshToken)
    reply.setCookie(UID_COOKIE_NAME, String(user.id), getUidCookieOpts())
    return reply.send({
      user,
      accessToken,
      refreshToken,
    })
  })

  // ─── POST /api/auth/refresh ───────────────────────────────────────────────

  app.post('/refresh', {
    config: {
      rateLimit: {
        max: 30,
        timeWindow: '1 minute' 
      },
    },
    schema: {
      tags: ['Auth'],
      summary: 'Refresh access token',
      description: 'Reads the refresh token from the `listify_refresh` cookie (or the request body), rotates it and returns a new access token.',
      security: [{ refreshCookie: [] }],
      body: {
        type: 'object',
        properties: {refreshToken: { type: 'string' },},
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    // Try cookie first (primary mechanism)
    let rawToken = request.cookies[COOKIE_NAME]
    const hasCookie = !!rawToken
    const hasBodyToken = !!request.body?.refreshToken

    app.log.debug({
      msg: 'Refresh attempt',
      hasCookie,
      hasBodyToken,
      cookieKeys: Object.keys(request.cookies),
      origin: request.headers.origin,
    })

    // Fall back to body token (for cross-origin scenarios where cookies fail)
    if (!rawToken && request.body?.refreshToken) {
      rawToken = request.body.refreshToken
    }

    if (!rawToken) {
      app.log.warn('Refresh failed: no token found')
      return reply.status(401).send({
        error: 'UNAUTHORIZED',
        message: 'No refresh token found' 
      })
    }

    const fallbackUserId = request.cookies[UID_COOKIE_NAME]
    const {
      accessToken, refreshToken
    } = await rotateRefreshToken(rawToken, fallbackUserId)

    // Always set cookie (works when request comes from same origin or proper proxy)
    setRefreshCookie(reply, refreshToken)

    app.log.debug('Refresh successful')

    // Always return refresh token in body (works for all scenarios)
    return reply.send({
      accessToken,
      refreshToken,
    })
  })

  // ─── POST /api/auth/logout ────────────────────────────────────────────────

  app.post('/logout', {
    schema: {
      tags: ['Auth'],
      summary: 'Log out',
      description: 'Deletes all refresh tokens for the user and clears the auth cookies.',
    },
    preHandler: authenticate,
  }, async (request, reply) => {
    await deleteUserRefreshTokens(request.user.id)
    clearRefreshCookie(reply)
    reply.clearCookie(UID_COOKIE_NAME, getUidCookieOpts())
    return reply.status(204).send()
  })

  // ─── GET /api/auth/me ─────────────────────────────────────────────────────

  app.get('/me', {
    schema: {
      tags: ['Auth'],
      summary: 'Current user',
      description: 'Returns the profile of the user who owns the access token.',
    },
    preHandler: authenticate,
  }, async (request, reply) => {
    const user = await getUserById(request.user.id)
    if (!user) {
      return reply.status(404).send({
        error: 'NOT_FOUND',
        message: 'User not found' 
      })
    }
    return reply.send(user)
  })
}
