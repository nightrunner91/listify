import { createHash } from 'node:crypto'
import {
  SignJWT,
  jwtVerify
} from 'jose'
import { nanoid } from 'nanoid'
import bcrypt from 'bcrypt'
import { db } from '../db/index.js'
import {
  users,
  refreshTokens,
  userSettings,
  loginEvents
} from '../db/schema.js'
import {
  eq,
  and,
  gt,
  lt,
  lte,
  desc
} from 'drizzle-orm'

const BCRYPT_ROUNDS = 12
const PASSWORD_HASH_PREFIX = 'sha256$'
const USER_AGENT_MAX_LENGTH = 512
/* Concurrent tabs can refresh with the same cookie at the same moment. Keep the rotated row
   valid briefly so the losing request still gets a working token instead of a 401 logout. */
const REFRESH_ROTATION_GRACE_MS = 60_000

export const LOGIN_EVENT_RETENTION_DAYS = 90
export const LOGIN_HISTORY_LIMIT = 20

export function prehashPassword(password) {
  return createHash('sha256').update(password, 'utf8').digest('hex')
}

export async function hashPassword(password) {
  const hash = await bcrypt.hash(prehashPassword(password), BCRYPT_ROUNDS)
  return `${PASSWORD_HASH_PREFIX}${hash}`
}

export function verifyPassword(password, storedHash) {
  if (typeof storedHash === 'string' && storedHash.startsWith(PASSWORD_HASH_PREFIX)) {
    return bcrypt.compare(
      prehashPassword(password),
      storedHash.slice(PASSWORD_HASH_PREFIX.length)
    )
  }
  // Legacy hashes were stored as raw bcrypt(password); bcrypt truncated at 72 bytes.
  return bcrypt.compare(password, storedHash)
}

function accessSecret() {
  return new TextEncoder().encode(process.env.JWT_ACCESS_SECRET)
}

function refreshSecret() {
  return new TextEncoder().encode(process.env.JWT_REFRESH_SECRET)
}

export async function signAccessToken(userId) {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime(process.env.JWT_ACCESS_EXPIRES_IN ?? '15m')
    .setIssuedAt()
    .sign(accessSecret())
}

export async function signRefreshToken(userId) {
  const jti = nanoid(64)
  const hash = await bcrypt.hash(jti, 10)
  const expiresInSeconds = parseExpiresInSeconds(process.env.JWT_REFRESH_EXPIRES_IN ?? '30d')
  const expiresAt = new Date(Date.now() + expiresInSeconds * 1000)

  await db.insert(refreshTokens).values({
    userId,
    tokenHash: hash,
    expiresAt,
  })

  return new SignJWT({
    sub: userId,
    jti 
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime(new Date(Date.now() + expiresInSeconds * 1000))
    .setIssuedAt()
    .sign(refreshSecret())
}

export function parseExpiresInSeconds(str) {
  const match = str.match(/^(\d+)([smhdwy])$/)
  if (!match) return parseInt(str, 10) || 2592000
  const value = parseInt(match[1], 10)
  const unit = match[2]
  const multipliers = {
    s: 1,
    m: 60,
    h: 3600,
    d: 86400,
    w: 604800,
    y: 31536000 
  }
  return value * (multipliers[unit] || 1)
}

export async function verifyAccessToken(token) {
  const { payload } = await jwtVerify(token, accessSecret())
  return payload
}

async function verifyRefreshTokenJWT(token) {
  const { payload } = await jwtVerify(token, refreshSecret())
  return {
    userId: String(payload.sub),
    jti: payload.jti 
  }
}

export async function rotateRefreshToken(rawToken) {
  let token
  try {
    token = await verifyRefreshTokenJWT(rawToken)
  } catch {
    throw Object.assign(new Error('Invalid or expired refresh token'), {
      statusCode: 401,
      code: 'INVALID_REFRESH_TOKEN'
    })
  }

  const {
    userId, jti
  } = token
  const now = new Date()
  const allValid = await db
    .select()
    .from(refreshTokens)
    .where(and(eq(refreshTokens.userId, userId), gt(refreshTokens.expiresAt, now)))

  for (const row of allValid) {
    const match = await bcrypt.compare(jti, row.tokenHash)
    if (match) {
      const graceEnd = new Date(now.getTime() + REFRESH_ROTATION_GRACE_MS)
      const nextExpiry = row.expiresAt < graceEnd ? row.expiresAt : graceEnd
      await db
        .update(refreshTokens)
        .set({ expiresAt: nextExpiry })
        .where(eq(refreshTokens.id, row.id))
      const accessToken = await signAccessToken(userId)
      const refreshToken = await signRefreshToken(userId)
      await db
        .delete(refreshTokens)
        .where(and(eq(refreshTokens.userId, userId), lte(refreshTokens.expiresAt, now)))
      return {
        accessToken,
        refreshToken,
        userId,
      }
    }
  }

  throw Object.assign(new Error('Invalid or expired refresh token'), {
    statusCode: 401,
    code: 'INVALID_REFRESH_TOKEN'
  })
}

export async function createUser(email, password) {
  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1)
  if (existing.length > 0) {
    throw Object.assign(new Error('Email already registered'), {
      statusCode: 409,
      code: 'EMAIL_TAKEN' 
    })
  }

  const passwordHash = await hashPassword(password)

  const [user] = await db
    .insert(users)
    .values({ 
      email, 
      password: passwordHash,
      username: `User-${nanoid(5)}`,
      avatarSeed: nanoid(10),
      handle: nanoid(8),
    })
    .returning({ 
      id: users.id, 
      email: users.email, 
      username: users.username,
      handle: users.handle,
      avatarStyle: users.avatarStyle,
      avatarSeed: users.avatarSeed,
      avatarOptions: users.avatarOptions,
      backgroundColor: users.backgroundColor,
      isPublic: users.isPublic,
      publicCategories: users.publicCategories,
      createdAt: users.createdAt 
    })

  await db.insert(userSettings).values({ userId: user.id }).onConflictDoNothing()

  return user
}

export async function verifyCredentials(email, password) {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1)

  const hash = user?.password ?? '$2b$12$invalidhashtopreventtimingattack000000000000000000000'
  const match = await verifyPassword(password, hash)

  if (!user || !match) {
    throw Object.assign(new Error('Invalid email or password'), {
      statusCode: 401,
      code: 'INVALID_CREDENTIALS' 
    })
  }

  // Upgrade legacy raw-bcrypt hashes on the first successful login.
  if (!user.password.startsWith(PASSWORD_HASH_PREFIX)) {
    const passwordHash = await hashPassword(password)
    await db
      .update(users)
      .set({
        password: passwordHash,
        updatedAt: new Date()
      })
      .where(eq(users.id, user.id))
  }

  return { 
    id: user.id, 
    email: user.email, 
    username: user.username,
    handle: user.handle,
    avatarStyle: user.avatarStyle,
    avatarSeed: user.avatarSeed,
    avatarOptions: user.avatarOptions,
    backgroundColor: user.backgroundColor,
    isPublic: user.isPublic,
    publicCategories: user.publicCategories,
    createdAt: user.createdAt 
  }
}

export async function getUserById(id) {
  const [user] = await db
    .select({ 
      id: users.id, 
      email: users.email, 
      username: users.username,
      handle: users.handle,
      avatarStyle: users.avatarStyle,
      avatarSeed: users.avatarSeed,
      avatarOptions: users.avatarOptions,
      backgroundColor: users.backgroundColor,
      isPublic: users.isPublic,
      publicCategories: users.publicCategories,
      createdAt: users.createdAt 
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1)

  return user ?? null
}

export async function deleteUserRefreshTokens(userId) {
  await db.delete(refreshTokens).where(eq(refreshTokens.userId, userId))
}

function detectBrowser(ua) {
  if (/Edg(?:e|A|iOS)?\//i.test(ua)) return 'Edge'
  if (/OPR\/|Opera/i.test(ua)) return 'Opera'
  if (/Chrome\/|CriOS\//i.test(ua)) return 'Chrome'
  if (/FxiOS\/|Firefox\//i.test(ua)) return 'Firefox'
  if (/Version\/[\d.]+.*Safari\//i.test(ua)) return 'Safari'
  return null
}

function detectOs(ua) {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS'
  if (/Android/i.test(ua)) return 'Android'
  if (/Windows NT/i.test(ua)) return 'Windows'
  if (/Mac OS X/i.test(ua)) return 'macOS'
  if (/CrOS/i.test(ua)) return 'ChromeOS'
  if (/Linux/i.test(ua)) return 'Linux'
  return null
}

function detectDeviceType(ua, os) {
  if (/iPad/i.test(ua)) return 'tablet'
  if (/Android/i.test(ua) && !/Mobile/i.test(ua)) return 'tablet'
  if (/iPhone|iPod|Android|Mobile/i.test(ua)) return 'mobile'
  if (['Windows', 'macOS', 'ChromeOS', 'Linux'].includes(os)) return 'desktop'
  return 'unknown'
}

/**
 * Compress a raw User-Agent header into stable browser/OS/device labels.
 * The full header is stored only truncated for audit, not shown in the UI.
 */
export function parseUserAgent(userAgent) {
  const ua = typeof userAgent === 'string' ? userAgent : ''
  if (!ua.trim()) {
    return {
      browser: null,
      os: null,
      deviceType: 'unknown',
    }
  }
  const os = detectOs(ua)
  return {
    browser: detectBrowser(ua),
    os,
    deviceType: detectDeviceType(ua, os),
  }
}

export async function recordLoginEvent({
  userId,
  ip,
  userAgent,
  source,
}) {
  const trimmedAgent = typeof userAgent === 'string'
    ? userAgent.replace(/[\r\n]+/g, ' ').trim().slice(0, USER_AGENT_MAX_LENGTH)
    : null

  await db.insert(loginEvents).values({
    userId,
    ip: String(ip ?? 'unknown').slice(0, 64),
    userAgent: trimmedAgent || null,
    source: source === 'google' ? 'google' : 'password',
  })
}

export async function listLoginEvents(userId, limit = LOGIN_HISTORY_LIMIT) {
  const safeLimit = Math.min(Math.max(Number(limit) || LOGIN_HISTORY_LIMIT, 1), 50)
  const cutoff = new Date(Date.now() - LOGIN_EVENT_RETENTION_DAYS * 24 * 60 * 60 * 1000)

  const rows = await db
    .select({
      id: loginEvents.id,
      ip: loginEvents.ip,
      userAgent: loginEvents.userAgent,
      source: loginEvents.source,
      createdAt: loginEvents.createdAt,
    })
    .from(loginEvents)
    .where(and(eq(loginEvents.userId, userId), gt(loginEvents.createdAt, cutoff)))
    .orderBy(desc(loginEvents.createdAt))
    .limit(safeLimit)

  return rows.map((row) => ({
    id: row.id,
    ip: row.ip,
    source: row.source,
    createdAt: row.createdAt,
    ...parseUserAgent(row.userAgent),
  }))
}

export async function purgeExpiredLoginEvents(retentionDays = LOGIN_EVENT_RETENTION_DAYS) {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000)
  await db.delete(loginEvents).where(lt(loginEvents.createdAt, cutoff))
}

export async function updateUserProfile(userId, data) {
  const [updated] = await db
    .update(users)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning({
      id: users.id,
      email: users.email,
      username: users.username,
      handle: users.handle,
      avatarStyle: users.avatarStyle,
      avatarSeed: users.avatarSeed,
      avatarOptions: users.avatarOptions,
      backgroundColor: users.backgroundColor,
      isPublic: users.isPublic,
      publicCategories: users.publicCategories,
      createdAt: users.createdAt,
    })

  return updated
}
