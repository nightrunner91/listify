import {
  and,
  eq,
  inArray,
  sql,
} from 'drizzle-orm'
import { db } from '../db/index.js'
import {
  records,
  VALID_CATEGORIES,
} from '../db/schema.js'
import {
  logActivity,
  logBatchActivities,
  checkEpisodeProgress,
} from './activity.service.js'

export const RECORD_LABELS = {
  games: ['playing_now', 'plan_to_play', 'on_hold', 'completed', 'dropped'],
  tvshows: ['watching_ongoing', 'watching_now', 'plan_to_watch', 'on_hold', 'watched_all', 'dropped'],
  films: ['plan_to_watch', 'watched', 'dropped'],
  anime: ['watching_ongoing', 'watching_now', 'plan_to_watch', 'on_hold', 'watched_all', 'dropped'],
  manga: ['read_ongoing', 'read_now', 'plan_to_read', 'on_hold', 'read', 'dropped'],
  books: ['read_now', 'plan_to_read', 'on_hold', 'read', 'dropped'],
  music: ['listening_now', 'on_repeat', 'plan_to_listen', 'listened_all', 'dropped'],
}

export const ALL_RECORD_LABELS = [...new Set(Object.values(RECORD_LABELS).flat())]

export function isValidLabelForCategory(category, label) {
  return Boolean(RECORD_LABELS[category]?.includes(label))
}

function serviceError(statusCode, code, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}

export async function listAllGrouped(userId) {
  const rows = await db
    .select()
    .from(records)
    .where(eq(records.userId, userId))

  const grouped = Object.fromEntries(VALID_CATEGORIES.map(category => [category, []]))
  for (const row of rows) {
    if (grouped[row.category]) grouped[row.category].push(row)
  }
  return grouped
}

export async function listRecords(userId, category = null, limit = null) {
  const query = db
    .select()
    .from(records)
    .where(category
      ? and(eq(records.userId, userId), eq(records.category, category))
      : eq(records.userId, userId))

  if (limit !== null && limit !== undefined) {
    return query.limit(limit)
  }
  return query
}

export async function findRecord(userId, id) {
  const [row] = await db
    .select()
    .from(records)
    .where(and(eq(records.id, id), eq(records.userId, userId)))
    .limit(1)
  return row || null
}

export async function getRecord(userId, id) {
  return findRecord(userId, id)
}

export async function createRecord(userId, category, input) {
  if (!VALID_CATEGORIES.includes(category)) {
    throw serviceError(400, 'VALIDATION_ERROR', 'Invalid category')
  }

  const {
    title,
    score = 0,
    liked = false,
    label,
    season = null,
    episode = null,
  } = input ?? {}

  const [record] = await db
    .insert(records)
    .values({
      userId,
      category,
      title,
      score,
      liked,
      label,
      season,
      episode,
    })
    .returning()

  await logActivity(userId, {
    action: 'record_created',
    category,
    entityId: record.id,
    entityName: title,
  })

  return record
}

const UPDATABLE_FIELDS = ['title', 'label', 'score', 'liked', 'season', 'episode']

export async function updateRecord(userId, id, input) {
  const updates = {}
  for (const field of UPDATABLE_FIELDS) {
    if (input && Object.prototype.hasOwnProperty.call(input, field) && input[field] !== undefined) {
      updates[field] = input[field]
    }
  }

  if (Object.keys(updates).length === 0) {
    throw serviceError(400, 'VALIDATION_ERROR', 'No fields to update')
  }

  const old = await findRecord(userId, id)
  if (!old) {
    throw serviceError(404, 'NOT_FOUND', 'Record not found')
  }

  updates.updatedAt = new Date()

  const [updated] = await db
    .update(records)
    .set(updates)
    .where(and(eq(records.id, id), eq(records.userId, userId)))
    .returning()

  const progressActivity = checkEpisodeProgress(old, updates)
  if (progressActivity) {
    await logActivity(userId, {
      action: progressActivity.action,
      category: progressActivity.category,
      entityId: progressActivity.entityId,
      entityName: updated.title,
      metadata: progressActivity.metadata,
    })
  }

  if (updates.title && (!old.title || old.title.trim() === '')) {
    await logActivity(userId, {
      action: 'record_created',
      category: old.category,
      entityId: id,
      entityName: updates.title,
    })
  }

  if (updates.score !== undefined && updates.score !== old.score) {
    await logActivity(userId, {
      action: 'record_score_updated',
      category: old.category,
      entityId: id,
      entityName: updated.title,
      metadata: { score: updates.score },
    })
  }
  if (updates.liked !== undefined && updates.liked !== old.liked) {
    await logActivity(userId, {
      action: updates.liked ? 'record_liked' : 'record_unliked',
      category: old.category,
      entityId: id,
      entityName: updated.title,
    })
  }
  if (updates.label !== undefined && updates.label !== old.label) {
    await logActivity(userId, {
      action: 'record_status_updated',
      category: old.category,
      entityId: id,
      entityName: updated.title,
      metadata: { label: updates.label },
    })
  }

  return updated
}

export async function deleteRecord(userId, id) {
  const [deleted] = await db
    .delete(records)
    .where(and(eq(records.id, id), eq(records.userId, userId)))
    .returning()

  if (!deleted) return null

  await logActivity(userId, {
    action: 'record_deleted',
    category: deleted.category,
    entityName: deleted.title,
  })

  return deleted
}

export async function bulkDeleteRecords(userId, ids) {
  if (!Array.isArray(ids) || ids.length === 0) return []

  const deletedRows = await db
    .delete(records)
    .where(and(eq(records.userId, userId), inArray(records.id, ids)))
    .returning()

  if (deletedRows.length > 0) {
    const activitiesToLog = deletedRows.map(row => ({
      action: 'record_deleted',
      category: row.category,
      entityName: row.title,
    }))
    await logBatchActivities(userId, activitiesToLog)
  }

  return deletedRows
}

export async function getStats(userId) {
  const rows = await db
    .select({
      category: records.category,
      score: records.score,
      liked: records.liked,
    })
    .from(records)
    .where(eq(records.userId, userId))

  const categories = Object.fromEntries(VALID_CATEGORIES.map(category => [
    category,
    {
      count: 0,
      averageScore: 0,
      liked: 0,
      _sum: 0,
    },
  ]))

  for (const row of rows) {
    const bucket = categories[row.category]
    if (!bucket) continue
    bucket.count += 1
    bucket._sum += Number(row.score) || 0
    if (row.liked) bucket.liked += 1
  }

  for (const category of VALID_CATEGORIES) {
    const bucket = categories[category]
    bucket.averageScore = bucket.count > 0
      ? Math.round((bucket._sum / bucket.count) * 100) / 100
      : 0
    delete bucket._sum
  }

  return {
    total: rows.length,
    categories,
  }
}

function escapeIlikePattern(value) {
  return value.replace(/[\\%_]/g, match => `\\${match}`)
}

export async function searchRecords(userId, query, category = null) {
  const trimmed = typeof query === 'string' ? query.trim() : ''
  if (!trimmed) return []

  const pattern = `%${escapeIlikePattern(trimmed)}%`
  const conditions = [
    eq(records.userId, userId),
    sql`${records.title} ILIKE ${pattern} ESCAPE '\\'`,
  ]
  if (category) {
    conditions.push(eq(records.category, category))
  }

  return db
    .select()
    .from(records)
    .where(and(...conditions))
    .limit(50)
}
