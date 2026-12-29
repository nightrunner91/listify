import {
  createUser,
  verifyCredentials,
  signAccessToken,
  signRefreshToken,
  rotateRefreshToken,
  getUserById,
  deleteUserRefreshTokens,
  parseExpiresInSeconds,
  recordLoginEvent,
  listLoginEvents,
  purgeExpiredLoginEvents,
  LOGIN_HISTORY_LIMIT
} from '../services/auth.service.js'
import { LOGIN_IP_RATE_LIMIT } from '../config/rate-limit.js'
import { loginThrottle } from '../services/login-throttle.js'
import { authenticate } from '../middleware/authenticate.js'
import {
  isGoogleOAuthConfigured,
  generateOAuthState,
  buildGoogleAuthUrl,
  getGoogleRedirectUri,
  getFrontendUrl,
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

function isFrontendCallbackRequest(request) {
  let frontendHost = null
  try {
    frontendHost = new URL(getFrontendUrl()).host
  } catch {
    frontendHost = null
  }
  const forwardedHost = String(request.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim()
  const requestHost = forwardedHost || String(request.headers.host || '')
  return Boolean(frontendHost && requestHost === frontendHost)
}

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
  const maxAge = parseExpiresInSeconds(process.env.JWT_REFRESH_EXPIRES_IN ?? '30d')
  return {
    httpOnly: true,
    secure: !isDev,
    sameSite: isDev ? 'lax' : 'none',
    path: '/',
    maxAge,
    expires: new Date(Date.now() + maxAge * 1000),
  }
}

function setRefreshCookie(reply, token) {
  reply.setCookie(COOKIE_NAME, token, getCookieOpts())
}

function clearRefreshCookie(reply) {
  reply.clearCookie(COOKIE_NAME, getCookieOpts())
}

function normalizeEmail(value) {
  return String(value ?? '').toLowerCase().trim()
}

async function recordLoginSafely(request, userId, source) {
  try {
    await recordLoginEvent({
      userId,
      ip: request.ip,
      userAgent: request.headers['user-agent'],
      source,
    })
  } catch (err) {
    request.log.warn({ err }, 'Failed to record login event')
  }
}

function purgeExpiredEventsSafely(log) {
  return purgeExpiredLoginEvents().catch((err) => {
    log.warn({ err }, 'Failed to purge expired login events')
  })
}

export default async function authRoutes(app) {
  const captcha = await createCaptcha()

  // Keep the login history within the retention window even without new logins.
  const loginEventCleanupTimer = setInterval(() => {
    purgeExpiredEventsSafely(app.log)
  }, 24 * 60 * 60 * 1000)
  loginEventCleanupTimer.unref?.()
  app.addHook('onReady', async () => {
    await purgeExpiredEventsSafely(app.log)
  })
  app.addHook('onClose', async () => {
    clearInterval(loginEventCleanupTimer)
  })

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
      description: 'Creates an account, returns an access token and sets the refresh cookie. Passwords are 8–128 characters and are SHA-256 pre-hashed before bcrypt so the full value is used. When ALTCHA_HMAC_SECRET is configured, the `altcha` proof-of-work payload is required.',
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

    const normalizedEmail = normalizeEmail(email)
    const user = await createUser(normalizedEmail, password)
    loginThrottle.reset(normalizedEmail)
    const accessToken = await signAccessToken(user.id)
    const refreshToken = await signRefreshToken(user.id)
    setRefreshCookie(reply, refreshToken)
    await recordLoginSafely(request, user.id, 'password')
    return reply.status(201).send({
      user,
      accessToken,
    })
  })

  // ─── POST /api/auth/login ─────────────────────────────────────────────────

  app.post('/login', {
    config: {
      rateLimit: {
        max: LOGIN_IP_RATE_LIMIT.max,
        timeWindow: LOGIN_IP_RATE_LIMIT.timeWindow,
      },
    },
    schema: {
      tags: ['Auth'],
      summary: 'Log in',
      description: 'Verifies credentials, returns an access token and sets the refresh cookie. Passwords are up to 128 characters and are SHA-256 pre-hashed before bcrypt so the full value is used.',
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
    const email = normalizeEmail(request.body.email)
    const { password } = request.body

    const throttle = loginThrottle.check(email)
    if (!throttle.allowed) {
      reply.header('Retry-After', String(Math.max(1, Math.ceil(throttle.retryAfterMs / 1000))))
      return reply.status(429).send({
        error: 'RATE_LIMITED',
        message: request.t('errors.RATE_LIMITED'),
      })
    }

    let user
    try {
      user = await verifyCredentials(email, password)
    } catch (err) {
      if (err.code === 'INVALID_CREDENTIALS') loginThrottle.recordFailure(email)
      throw err
    }
    loginThrottle.reset(email)

    const accessToken = await signAccessToken(user.id)
    const refreshToken = await signRefreshToken(user.id)
    setRefreshCookie(reply, refreshToken)
    await recordLoginSafely(request, user.id, 'password')
    return reply.send({
      user,
      accessToken,
    })
  })

  // ─── GET /api/auth/login-history ──────────────────────────────────────────

  app.get('/login-history', {
    schema: {
      tags: ['Auth'],
      summary: 'Recent sign-ins',
      description: 'Returns the latest successful sign-ins for the current user, newest first. IP addresses and device details are kept for 90 days and visible only to the account owner.',
    },
    preHandler: authenticate,
  }, async (request, reply) => {
    const events = await listLoginEvents(request.user.id, LOGIN_HISTORY_LIMIT)
    return reply.send(events)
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

      /* With the same-origin API proxy the state cookie lives on the frontend host, while Google
         still redirects to the API origin. Bounce the browser through the frontend proxy once so
         the callback can read that cookie. */
      if (!cookieState && !isFrontendCallbackRequest(request)) {
        const queryIndex = request.url.indexOf('?')
        const query = queryIndex === -1 ? '' : request.url.slice(queryIndex)
        return reply.redirect(`${getFrontendUrl()}/api/auth/google/callback${query}`)
      }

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
      description: 'Consumes the one-time code from the OAuth redirect, sets the httpOnly refresh cookie and returns an access token.',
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

    const accessToken = await signAccessToken(user.id)
    const refreshToken = await signRefreshToken(user.id)
    setRefreshCookie(reply, refreshToken)
    await recordLoginSafely(request, user.id, 'google')
    return reply.send({
      user,
      accessToken,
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
      description: 'Reads the refresh token from the httpOnly `listify_refresh` cookie, rotates it and returns a new access token.',
      security: [{ refreshCookie: [] }],
    },
  }, async (request, reply) => {
    const rawToken = request.cookies[COOKIE_NAME]
    if (!rawToken) {
      return reply.status(401).send({
        error: 'UNAUTHORIZED',
        message: 'No refresh token found' 
      })
    }

    const {
      accessToken,
      refreshToken
    } = await rotateRefreshToken(rawToken)

    setRefreshCookie(reply, refreshToken)

    return reply.send({ accessToken })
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
