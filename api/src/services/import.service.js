/**
 * Shared helpers for native Listify imports and imports from external services.
 *
 * The functions in this module are intentionally free of side effects where
 * possible so they can be reused by both routes and tests.
 */
import { getErrorMessage } from '../config/errors.js'
import { db } from '../db/index.js'
import { records } from '../db/schema.js'

/** Maximum number of records accepted by the external commit endpoint. */
export const MAX_EXTERNAL_RECORDS = 10_000

/** Allowed status labels per external source/category. */
export const EXTERNAL_SOURCES = {
  steam: {
    category: 'games',
    labels: ['playing_now', 'plan_to_play', 'on_hold', 'completed', 'dropped'],
  },
  hltb: {
    category: 'games',
    labels: ['playing_now', 'plan_to_play', 'on_hold', 'completed', 'dropped'],
  },
  mvgl: {
    category: 'games',
    labels: ['playing_now', 'plan_to_play', 'on_hold', 'completed', 'dropped'],
  },
  letterboxd: {
    category: 'films',
    labels: ['plan_to_watch', 'watched', 'dropped'],
  },
  goodreads: {
    category: 'books',
    labels: ['read_now', 'plan_to_read', 'on_hold', 'read', 'dropped'],
  },
  storygraph: {
    category: 'books',
    labels: ['read_now', 'plan_to_read', 'on_hold', 'read', 'dropped'],
  },
  mal: {
    categories: {
      anime: ['watching_now', 'plan_to_watch', 'on_hold', 'watched_all', 'dropped'],
      manga: ['read_now', 'plan_to_read', 'on_hold', 'read', 'dropped'],
    },
  },
  imdb: {
    categories: {
      tvshows: ['watching_ongoing', 'watching_now', 'plan_to_watch', 'on_hold', 'watched_all', 'dropped'],
      films: ['plan_to_watch', 'watched', 'dropped'],
    },
  },
  shikimori: {
    categories: {
      anime: ['watching_now', 'plan_to_watch', 'on_hold', 'watched_all', 'dropped'],
      manga: ['read_now', 'plan_to_read', 'on_hold', 'read', 'dropped'],
    },
  },
  myshows: {
    categories: {
      tvshows: ['watching_ongoing', 'watching_now', 'plan_to_watch', 'on_hold', 'watched_all', 'dropped'],
      films: ['plan_to_watch', 'watched', 'dropped'],
    },
  },
  spotify: {
    category: 'music',
    labels: ['listening_now', 'on_repeat', 'plan_to_listen', 'listened_all', 'dropped'],
  },
  apple_music: {
    category: 'music',
    labels: ['listening_now', 'on_repeat', 'plan_to_listen', 'listened_all', 'dropped'],
  },
}

function getSourceCategories(config) {
  if (config.categories) return config.categories
  return { [config.category]: config.labels }
}

/**
 * Create an application error that should be returned to the client verbatim,
 * including errors with status codes >= 500 (e.g. upstream failures).
 */
export function createImportError(statusCode, code, message) {
  const error = new Error(message ?? getErrorMessage(code))
  error.statusCode = statusCode
  error.code = code
  error.expose = true
  return error
}

/**
 * Normalize a title for duplicate detection: trim, collapse whitespace, lowercase.
 * @param {unknown} title
 * @returns {string}
 */
export function normalizeTitle(title) {
  return String(title ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
}

/**
 * Round a score to Listify's 0–5 half-point scale.
 * Non-numeric values and non-finite numbers become 0.
 *
 * @param {unknown} raw
 * @returns {number}
 */
export function normalizeScore(raw) {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0
  const clamped = Math.min(5, Math.max(0, raw))
  return Math.round(clamped * 2) / 2
}

/**
 * Sanitize a record before inserting it into the database.
 *
 * Defaults preserve the exact behaviour of the native `POST /api/import`
 * endpoint. External imports pass `trimTitle: true` and `allowedLabels`.
 *
 * @param {Object} raw
 * @param {string} category
 * @param {Object} [options]
 * @param {string[]|null} [options.allowedLabels]
 * @param {boolean} [options.trimTitle]
 * @returns {Object|null}
 */
export function sanitizeRecord(raw, category, {
  allowedLabels = null,
  trimTitle = false,
} = {}) {
  if (!raw || typeof raw !== 'object') return null
  if (!raw.title || !raw.label) return null

  let title = String(raw.title)
  let label = String(raw.label)
  if (trimTitle) {
    title = title.trim()
    label = label.trim()
  }
  if (!title || !label) return null
  if (allowedLabels && !allowedLabels.includes(label)) return null

  return {
    category,
    title: title.slice(0, 500),
    score: normalizeScore(raw.score),
    liked: typeof raw.liked === 'boolean' ? raw.liked : false,
    label: label.slice(0, 100),
    season: raw.season != null ? Math.min(9999, Math.max(0, Number(raw.season))) : null,
    episode: raw.episode != null ? Math.min(99999, Math.max(0, Number(raw.episode))) : null,
  }
}

function recordKey(category, title, normalize) {
  const keyTitle = normalize ? normalizeTitle(title) : String(title ?? '').toLowerCase()
  return `${category}::${keyTitle}`
}

/**
 * Build a Set of `category::normalizedTitle` keys for existing records.
 */
export function buildExistingKeySet(existingRecords, { normalize = false } = {}) {
  const keys = new Set()
  for (const record of existingRecords || []) {
    if (!record || !record.category) continue
    keys.add(recordKey(record.category, record.title, normalize))
  }
  return keys
}

/**
 * Split candidate records into ones to insert and duplicate descriptors.
 *
 * @param {Object[]} candidates - sanitized records
 * @param {Object[]} existingRecords - rows from the database or another source
 * @param {Object} [options]
 * @param {boolean} [options.normalize=true] - use normalizeTitle for keys
 * @param {boolean} [options.dedupePayload=true] - also drop duplicates inside candidates
 * @param {boolean} [options.includeCategory=false] - include category in duplicate descriptors
 * @returns {{ toAdd: Object[], duplicates: Array<{title: string, label: string}> }}
 */
export function dedupeRecords(candidates, existingRecords, {
  normalize = true,
  dedupePayload = true,
  includeCategory = false,
} = {}) {
  const existingKeys = buildExistingKeySet(existingRecords, { normalize })
  const seen = new Set()
  const toAdd = []
  const duplicates = []

  for (const record of candidates || []) {
    if (!record || !record.category) continue
    const key = recordKey(record.category, record.title, normalize)
    const isDuplicate = existingKeys.has(key) || (dedupePayload && seen.has(key))
    if (isDuplicate) {
      duplicates.push({
        ...(includeCategory ? { category: record.category } : {}),
        title: record.title,
        label: record.label
      })
      continue
    }
    seen.add(key)
    toAdd.push(record)
  }

  return {
    toAdd,
    duplicates 
  }
}

/**
 * Build the stateless preview response for an external source.
 *
 * @param {'steam'|'letterboxd'|'goodreads'|'storygraph'|'mal'|'imdb'|'shikimori'|'hltb'|'mvgl'|'myshows'|'spotify'|'apple_music'} source
 * @param {Object[]} rawRecords
 * @param {Object[]} existingRecords
 * @param {string[]} [warnings]
 */
export function buildPreview(source, rawRecords, existingRecords, warnings = []) {
  const config = EXTERNAL_SOURCES[source]
  if (!config) {
    throw createImportError(400, 'VALIDATION_ERROR', `Unsupported import source: ${source}`)
  }
  const categories = getSourceCategories(config)
  const isMultiCategory = Object.keys(categories).length > 1

  const sanitized = []
  for (const raw of rawRecords || []) {
    const category = raw?.category
    const allowedLabels = category ? categories[category] : null
    if (!allowedLabels) continue
    const sanitizedRecord = sanitizeRecord(raw, category, {
      allowedLabels,
      trimTitle: true,
    })
    if (!sanitizedRecord) continue
    // The preview contract exposes only the fields the client will send back.
    sanitized.push({
      category: sanitizedRecord.category,
      title: sanitizedRecord.title,
      label: sanitizedRecord.label,
      score: sanitizedRecord.score,
      liked: sanitizedRecord.liked,
    })
  }

  const {
    toAdd, duplicates
  } = dedupeRecords(sanitized, existingRecords, {
    normalize: true,
    dedupePayload: true,
    includeCategory: isMultiCategory,
  })

  return {
    source,
    total: sanitized.length,
    toAdd,
    duplicates,
    warnings: Array.isArray(warnings) ? warnings : [],
  }
}

/**
 * Validate the payload sent to `POST /api/import/external/commit`.
 * Throws a 400 error with code VALIDATION_ERROR on the first invalid field.
 *
 * @param {string} source
 * @param {Object[]} rawRecords
 * @returns {Object[]} sanitized records ready for deduplication/insertion
 */
export function validateExternalCommitPayload(source, rawRecords) {
  const config = EXTERNAL_SOURCES[source]
  if (!config) {
    throw createImportError(400, 'VALIDATION_ERROR', 'Unsupported import source')
  }
  const categories = getSourceCategories(config)
  if (!Array.isArray(rawRecords)) {
    throw createImportError(400, 'VALIDATION_ERROR', 'records must be an array')
  }
  if (rawRecords.length > MAX_EXTERNAL_RECORDS) {
    throw createImportError(
      400,
      'VALIDATION_ERROR',
      `records must contain at most ${MAX_EXTERNAL_RECORDS} items`,
    )
  }

  const validated = []
  for (let index = 0; index < rawRecords.length; index++) {
    const raw = rawRecords[index]
    const label = `records[${index}]`
    if (!raw || typeof raw !== 'object') {
      throw createImportError(400, 'VALIDATION_ERROR', `${label} must be an object`)
    }
    const allowedLabels = typeof raw.category === 'string' ? categories[raw.category] : null
    if (!allowedLabels) {
      const expected = Object.keys(categories)
      const message = expected.length === 1
        ? `${label}.category must be "${expected[0]}" for source "${source}"`
        : `${label}.category must be one of: ${expected.join(', ')}`
      throw createImportError(400, 'VALIDATION_ERROR', message)
    }
    if (typeof raw.title !== 'string') {
      throw createImportError(400, 'VALIDATION_ERROR', `${label}.title must be a string`)
    }
    const title = raw.title.trim()
    if (!title || title.length > 500) {
      throw createImportError(
        400,
        'VALIDATION_ERROR',
        `${label}.title must be a non-empty string of at most 500 characters`,
      )
    }
    if (typeof raw.label !== 'string' || !allowedLabels.includes(raw.label)) {
      throw createImportError(
        400,
        'VALIDATION_ERROR',
        `${label}.label must be one of: ${allowedLabels.join(', ')}`,
      )
    }
    if (
      raw.score !== undefined && (
        typeof raw.score !== 'number' ||
        !Number.isFinite(raw.score) ||
        raw.score < 0 ||
        raw.score > 5 ||
        !Number.isInteger(raw.score * 2)
      )
    ) {
      throw createImportError(
        400,
        'VALIDATION_ERROR',
        `${label}.score must be a number between 0 and 5 in increments of 0.5`,
      )
    }
    if (raw.liked !== undefined && typeof raw.liked !== 'boolean') {
      throw createImportError(400, 'VALIDATION_ERROR', `${label}.liked must be a boolean`)
    }

    validated.push({
      category: raw.category,
      title,
      label: raw.label,
      score: raw.score ?? 0,
      liked: raw.liked ?? false,
      season: null,
      episode: null,
    })
  }
  return validated
}

/**
 * Insert rows into the records table using chunked multi-row inserts to stay
 * below PostgreSQL's parameter limit. Pass a transaction as `executor` when
 * the caller needs atomicity across chunks.
 */
export async function insertRecords(rows, executor = db, chunkSize = 1000) {
  if (!rows || rows.length === 0) return 0
  for (let offset = 0; offset < rows.length; offset += chunkSize) {
    await executor
      .insert(records)
      .values(rows.slice(offset, offset + chunkSize))
  }
  return rows.length
}
