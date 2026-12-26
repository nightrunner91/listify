#!/usr/bin/env node
/**
 * Seed the ten public demo collections.
 *
 * Local:
 *   cd api && npm run db:seed:demo
 *
 * Production (inside the Railway container, DATABASE_URL is already set):
 *   railway ssh --service "Listify Backend" -- node scripts/seed-demo-users.js --prod --yes
 *
 * Flags:
 *   --target=local|prod   explicit target; remote hosts are refused without --prod
 *   --reset               delete demo users first (cascade) and re-create them
 *   --refresh             move existing demo activity timestamps back to "now"
 *   --dry-run             print what would happen, write nothing
 *   --yes                 required for a remote target
 *
 * Demo accounts are identified by the demo+*@listify.local email pattern.
 * No other user is ever touched.
 */

import crypto from 'node:crypto'
import bcrypt from 'bcrypt'
import { eq, like, sql } from 'drizzle-orm'
import { db } from '../src/db/index.js'
import {
  activities,
  customLists,
  customListRecords,
  records,
  userSettings,
  users,
  VALID_CATEGORIES,
} from '../src/db/schema.js'
import { personas } from './seed/personas.js'

const DEMO_EMAIL_PATTERN = 'demo+%@listify.local'
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const BCRYPT_ROUNDS = 12

const args = new Set(process.argv.slice(2))
const hasFlag = name => args.has(name)
const optionValue = name => {
  const prefix = `${name}=`
  const raw = process.argv.slice(2).find(arg => arg.startsWith(prefix))
  return raw ? raw.slice(prefix.length) : null
}

const wantsProd = hasFlag('--prod') || optionValue('--target') === 'prod'
const wantsLocal = optionValue('--target') === 'local'
const doReset = hasFlag('--reset')
const doRefresh = hasFlag('--refresh')
const dryRun = hasFlag('--dry-run')
const confirmed = hasFlag('--yes')

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  console.error('[seed] DATABASE_URL is not set. Run through npm (local) or railway ssh (prod).')
  process.exit(1)
}

let targetHost = ''
try {
  targetHost = new URL(databaseUrl).hostname
} catch {
  console.error('[seed] DATABASE_URL is not a valid connection string.')
  process.exit(1)
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', 'db', 'postgres'])
const isLocal = LOCAL_HOSTS.has(targetHost)
const targetLabel = isLocal ? 'local' : 'remote'

if (!isLocal && !wantsProd) {
  console.error(`[seed] Refusing to write to ${targetHost} without --prod.`)
  process.exit(1)
}
if (wantsLocal && !isLocal) {
  console.error(`[seed] --target=local but DATABASE_URL points at ${targetHost}.`)
  process.exit(1)
}
if (!isLocal && !confirmed) {
  console.error(`[seed] Remote target ${targetHost} needs --yes.`)
  process.exit(1)
}

const now = Date.now()
const nowDate = new Date(now)

function mulberry32(seed) {
  let a = seed
  return function random() {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seedFromString(value) {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

const hoursAgo = hours => new Date(now - hours * HOUR)

/** Shift a persona's recent-activity window so its newest event lands in the last 2-30 hours. */
function recentForSeed(persona) {
  const newest = Math.min(...persona.recent.map(item => item.hoursAgo))
  const targetNewest = 2 + (seedFromString(`${persona.handle}:last-seen`) % 29)
  const shift = newest - targetNewest
  return persona.recent.map(item => ({
    ...item,
    hoursAgo: Math.max(0.25, item.hoursAgo - shift),
  }))
}

/** Build records, custom lists and activities for a persona at the current time. */
function preparePersona(persona) {
  const random = mulberry32(seedFromString(persona.handle))
  const joinedAt = new Date(now - persona.joinedDaysAgo * DAY)
  const effectiveRecent = recentForSeed(persona)

  const recordRows = Object.values(persona.records).flat().map(record => {
    const span = Math.max(DAY, now - joinedAt.getTime() - DAY)
    const createdAt = new Date(joinedAt.getTime() + DAY + random() * span)
    return {
      ...record,
      createdAt,
      updatedAt: createdAt,
    }
  })

  const byKey = new Map(recordRows.map(record => [`${record.category}::${record.title}`, record]))
  const recent = [...effectiveRecent]
    .map((item, index) => ({
      ...item,
      at: new Date(hoursAgo(item.hoursAgo).getTime() - Math.floor(random() * 3_000_000) - index * 60_000),
    }))
    .sort((a, b) => a.at - b.at)

  for (const item of recent) {
    const record = item.title ? byKey.get(`${item.category}::${item.title}`) : null
    if (!record) continue

    if (item.action === 'record_created') record.createdAt = item.at
    if (item.action === 'record_status_updated' && item.label) record.label = item.label
    if (item.action === 'record_score_updated' && item.score !== undefined) record.score = item.score
    if (item.action === 'record_liked') record.liked = true
    if (item.action === 'record_unliked') record.liked = false
    if (item.action === 'record_episode_incremented') {
      record.season = item.season ?? null
      record.episode = item.episode ?? null
    }

    if (item.at > record.updatedAt) record.updatedAt = item.at
    if (record.updatedAt < record.createdAt) record.updatedAt = record.createdAt
  }

  const lastActiveHoursAgo = Math.min(...effectiveRecent.map(item => item.hoursAgo))

  return { joinedAt, recordRows, recent, lastActiveHoursAgo }
}

function activityMetadata(item) {
  if (item.action === 'record_score_updated') return { score: item.score }
  if (item.action === 'record_status_updated') return { label: item.label }
  if (item.action === 'record_episode_incremented') {
    return {
      season: item.season ?? null,
      episode: item.episode ?? null,
      isSeasonTransition: false,
    }
  }
  if (item.action === 'collection_imported') return { count: item.count }
  return null
}

async function insertPersona(persona, passwordHash) {
  const { joinedAt, recordRows, recent } = preparePersona(persona)
  const publicCategories = VALID_CATEGORIES.filter(
    category => (persona.records[category]?.length ?? 0) > 0,
  )

  return db.transaction(async tx => {
    const [user] = await tx.insert(users).values({
      email: persona.email,
      password: passwordHash,
      username: persona.username,
      handle: persona.handle,
      avatarStyle: persona.avatarStyle,
      avatarSeed: persona.avatarSeed,
      avatarOptions: persona.avatarOptions ?? {},
      backgroundColor: persona.backgroundColor,
      isPublic: true,
      publicCategories,
      createdAt: joinedAt,
      updatedAt: nowDate,
    }).returning({ id: users.id })

    await tx.insert(userSettings).values({
      userId: user.id,
      theme: persona.theme ?? 'system',
      updatedAt: nowDate,
    }).onConflictDoNothing()

    const insertedRecords = await tx.insert(records).values(recordRows.map(record => ({
      userId: user.id,
      category: record.category,
      title: record.title,
      score: record.score,
      liked: record.liked,
      label: record.label,
      season: record.season,
      episode: record.episode,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    }))).returning({
      id: records.id,
      category: records.category,
      title: records.title,
    })

    const recordIdByKey = new Map(
      insertedRecords.map(record => [`${record.category}::${record.title}`, record.id]),
    )

    const listRows = await tx.insert(customLists).values(persona.customLists.map(list => {
      const createdAt = new Date(joinedAt.getTime() + (now - joinedAt.getTime()) * (0.3 + Math.random() * 0.4))
      return {
        userId: user.id,
        name: list.name,
        isPublic: true,
        createdAt,
        updatedAt: new Date(createdAt.getTime() + 3 * DAY),
      }
    })).returning({ id: customLists.id, name: customLists.name })

    const listIdByName = new Map(listRows.map(list => [list.name, list.id]))
    const listRecordValues = []
    for (const list of persona.customLists) {
      const listId = listIdByName.get(list.name)
      for (const title of list.items) {
        listRecordValues.push({
          listId,
          userId: user.id,
          title,
          createdAt: new Date(now - Math.random() * 40 * DAY),
        })
      }
    }
    if (listRecordValues.length > 0) {
      await tx.insert(customListRecords).values(listRecordValues)
    }

    const activityValues = recent.map(item => {
      const entityId = item.title
        ? recordIdByKey.get(`${item.category}::${item.title}`) ?? null
        : null
      return {
        userId: user.id,
        action: item.action,
        category: item.category ?? null,
        entityId,
        entityName: item.title ?? null,
        metadata: activityMetadata(item),
        isDeleted: false,
        createdAt: item.at,
      }
    })

    if (activityValues.length > 0) {
      await tx.insert(activities).values(activityValues)
    }

    return { records: recordRows.length, lists: listRows.length, activities: activityValues.length }
  })
}

async function deleteDemoUsers() {
  const deleted = await db.delete(users)
    .where(like(users.email, DEMO_EMAIL_PATTERN))
    .returning({ id: users.id, handle: users.handle })
  return deleted
}

async function refreshDemoUsers() {
  let changed = 0
  for (const persona of personas) {
    const [user] = await db.select({ id: users.id }).from(users)
      .where(eq(users.email, persona.email)).limit(1)
    if (!user) {
      console.warn(`[seed] ${persona.handle}: missing, run the full seed first`)
      continue
    }

    const [row] = await db.select({ newest: sql`max(${activities.createdAt})` })
      .from(activities).where(eq(activities.userId, user.id))
    if (!row?.newest) continue

    const newestMs = new Date(row.newest).getTime()
    const lastActiveHoursAgo = Math.min(...recentForSeed(persona).map(item => item.hoursAgo))
    const targetNewest = now - lastActiveHoursAgo * HOUR
    const deltaMs = Math.round(targetNewest - newestMs)
    if (!Number.isFinite(deltaMs)) {
      console.warn(`[seed] ${persona.handle}: could not compute a timestamp shift`)
      continue
    }
    if (Math.abs(deltaMs) < 60_000) continue

    await db.execute(sql`
      UPDATE activities
      SET created_at = created_at + ${String(deltaMs)}::double precision * interval '1 millisecond'
      WHERE user_id = ${user.id}
    `)
    changed += 1
    console.log(`[seed] ${persona.handle}: shifted activity by ${(deltaMs / HOUR).toFixed(1)}h`)
  }
  return changed
}

async function main() {
  console.log(`[seed] target: ${targetLabel} (${targetHost})`)
  console.log(`[seed] mode: ${doRefresh ? 'refresh' : doReset ? 'reset + seed' : 'seed'}${dryRun ? ' (dry run)' : ''}`)

  if (doRefresh) {
    if (dryRun) {
      console.log('[seed] would refresh demo activity timestamps')
      return
    }
    const changed = await refreshDemoUsers()
    console.log(`[seed] refreshed ${changed} of ${personas.length} profiles`)
    return
  }

  const demoUserCount = await db.select({ count: sql`count(*)` }).from(users)
    .where(like(users.email, DEMO_EMAIL_PATTERN))
  console.log(`[seed] existing demo users: ${demoUserCount[0]?.count ?? 0}`)

  if (dryRun) {
    for (const persona of personas) {
      const { recordRows, lastActiveHoursAgo } = preparePersona(persona)
      const categories = VALID_CATEGORIES.filter(category => (persona.records[category]?.length ?? 0) > 0)
      console.log(`[seed] ${persona.handle.padEnd(18)} ${String(recordRows.length).padStart(3)} records, ${categories.length} public categories, last active ${lastActiveHoursAgo.toFixed(1)}h ago`)
    }
    return
  }

  if (doReset) {
    const deleted = await deleteDemoUsers()
    console.log(`[seed] removed ${deleted.length} demo users`)
  }

  const password = crypto.randomBytes(9).toString('base64url')
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
  let inserted = 0
  let skipped = 0

  for (const persona of personas) {
    const [existingEmail] = await db.select({ id: users.id }).from(users)
      .where(eq(users.email, persona.email)).limit(1)
    if (existingEmail) {
      skipped += 1
      console.log(`[seed] ${persona.handle}: already exists, skipped`)
      continue
    }

    const [handleOwner] = await db.select({ id: users.id, email: users.email }).from(users)
      .where(eq(users.handle, persona.handle)).limit(1)
    if (handleOwner) {
      throw new Error(`Handle @${persona.handle} is taken by ${handleOwner.email}; resolve it first.`)
    }

    const result = await insertPersona(persona, passwordHash)
    inserted += 1
    console.log(`[seed] ${persona.handle}: ${result.records} records, ${result.lists} lists, ${result.activities} activities`)
  }

  const baseUrl = targetLabel === 'local'
    ? 'http://localhost:5173/cabinet/#/u'
    : 'https://listify-me.up.railway.app/cabinet/#/u'

  console.log(`[seed] inserted ${inserted}, skipped ${skipped}`)
  if (inserted > 0 && skipped < personas.length) {
    console.log(`[seed] demo password (not stored anywhere): ${password}`)
  }
  console.log('[seed] profiles:')
  for (const persona of personas) {
    console.log(`  ${baseUrl}/${persona.handle}`)
  }
}

main()
  .then(() => process.exit(0))
  .catch(error => {
    console.error('[seed] failed:', error)
    process.exit(1)
  })
