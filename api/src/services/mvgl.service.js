/**
 * MyVideoGameList (MVGL) export import service.
 *
 * MyVideoGameList downloads the complete game list as CSV or JSON from the
 * account settings. The export format is not documented, so the parser accepts
 * common header/key spellings, a wrapped JSON payload or arrays grouped by
 * status, and normalizes entries into Listify game records.
 */
import Papa from 'papaparse'
import {
  createImportError,
  MAX_EXTERNAL_RECORDS,
  normalizeScore,
  normalizeTitle,
} from './import.service.js'

export const MVGL_TRUNCATED_WARNING = 'RECORDS_TRUNCATED'

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

const STATUS_MAP = new Map([
  ['playing', 'playing_now'],
  ['play', 'playing_now'],
  ['playing now', 'playing_now'],
  ['currently playing', 'playing_now'],
  ['continuously playing', 'playing_now'],
  ['continuous playing', 'playing_now'],
  ['continuously', 'playing_now'],
  ['continuous', 'playing_now'],
  ['replaying', 'completed'],
  ['replay', 'completed'],
  ['replayed', 'completed'],
  ['completed', 'completed'],
  ['complete', 'completed'],
  ['finished', 'completed'],
  ['beaten', 'completed'],
  ['played', 'completed'],
  ['on hold', 'on_hold'],
  ['onhold', 'on_hold'],
  ['hold', 'on_hold'],
  ['paused', 'on_hold'],
  ['stalled', 'on_hold'],
  ['dropped', 'dropped'],
  ['drop', 'dropped'],
  ['abandoned', 'dropped'],
  ['retired', 'dropped'],
  ['plan to play', 'plan_to_play'],
  ['planning to play', 'plan_to_play'],
  ['planned', 'plan_to_play'],
  ['plan', 'plan_to_play'],
  ['backlog', 'plan_to_play'],
  ['want to play', 'plan_to_play'],
])

const STATUS_PRIORITY = [
  'completed',
  'playing_now',
  'dropped',
  'on_hold',
  'plan_to_play',
]

const TITLE_KEYS = [
  'title',
  'name',
  'game',
  'game title',
  'game name',
  'game title name',
  'game name title',
]

const STATUS_KEYS = [
  'status',
  'list',
  'list status',
  'list name',
  'game status',
  'status name',
  'state',
  'section',
]

const RATING_KEYS = [
  'rating',
  'score',
  'user rating',
  'my rating',
  'your rating',
  'rating out of 10',
  'score out of 10',
]

function invalidFile(message = 'Uploaded file is not a valid MyVideoGameList export') {
  return createImportError(400, 'MVGL_INVALID_FILE', message)
}

function fileTooLarge(message = 'MyVideoGameList export file is too large') {
  return createImportError(413, 'MVGL_FILE_TOO_LARGE', message)
}

function normalizeKey(value) {
  return String(value ?? '')
    .replace(/^\uFEFF/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function normalizeStatus(value) {
  const token = normalizeKey(value)
  return STATUS_MAP.get(token) || null
}

function toText(value) {
  if (value === undefined || value === null) return ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    const nested = buildEntryMap(value)
    for (const key of ['name', 'title', 'label', 'value', 'text']) {
      if (nested.has(key)) {
        const text = toText(nested.get(key))
        if (text.trim()) return text
      }
    }
  }
  return ''
}

function buildEntryMap(entry) {
  const map = new Map()
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return map
  for (const [key, value] of Object.entries(entry)) {
    const normalized = normalizeKey(key)
    if (normalized && !map.has(normalized)) map.set(normalized, value)
  }
  return map
}

function pickText(map, keys) {
  for (const key of keys) {
    if (!map.has(key)) continue
    const text = toText(map.get(key))
    if (text.trim()) return text
  }
  return ''
}

function resolveTitle(map) {
  const direct = pickText(map, TITLE_KEYS)
  return direct.trim() ? cleanTitle(direct) : ''
}

function cleanTitle(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

function parseRating(value) {
  const raw = toText(value).trim().replace(',', '.')
  if (!raw || /^[-–—]+$/.test(raw) || /^(n\/?a|none|null|unrated)$/i.test(raw)) return 0
  const match = raw.match(/\d+(?:\.\d+)?/)
  if (!match) return 0
  const rating = Number(match[0])
  if (!Number.isFinite(rating) || rating <= 0) return 0
  // MyVideoGameList uses a 1–10 scale; Listify stores 0–5 half points.
  return normalizeScore(Math.min(10, rating) / 2)
}

function priority(label) {
  const index = STATUS_PRIORITY.indexOf(label)
  return index === -1 ? STATUS_PRIORITY.length : index
}

function addRecord(byTitle, entry) {
  const normalized = normalizeTitle(entry.title)
  if (!normalized) return
  const existing = byTitle.get(normalized)
  if (!existing) {
    byTitle.set(normalized, {
      category: 'games',
      title: entry.title.slice(0, 500),
      label: entry.label,
      score: entry.score,
      liked: false,
      season: null,
      episode: null,
    })
    return
  }
  if (priority(entry.label) < priority(existing.label)) {
    existing.label = entry.label
  }
  if (entry.score > existing.score) {
    existing.score = entry.score
  }
}

function parseEntries(items) {
  const byTitle = new Map()
  for (const item of items) {
    const title = resolveTitle(item.map)
    if (!title) continue
    const label = item.forcedStatus || normalizeStatus(pickText(item.map, STATUS_KEYS))
    if (!label) continue
    addRecord(byTitle, {
      title,
      label,
      score: parseRating(pickText(item.map, RATING_KEYS)),
    })
  }
  return [...byTitle.values()]
}

function decodeUpload(input) {
  let bytes
  if (input instanceof Uint8Array) bytes = Buffer.from(input)
  else if (input instanceof ArrayBuffer) bytes = Buffer.from(new Uint8Array(input))
  else throw invalidFile()

  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw fileTooLarge('MyVideoGameList export file is too large (max 10 MB)')
  }
  if (bytes.byteLength === 0) {
    throw invalidFile('Uploaded MyVideoGameList export file is empty')
  }
  if (bytes.includes(0)) {
    throw invalidFile()
  }
  return bytes.toString('utf8')
}

function parseCsvExport(text) {
  const cleaned = String(text ?? '').replace(/^\uFEFF/, '')
  const result = Papa.parse(cleaned, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: normalizeKey,
  })
  const rows = Array.isArray(result.data) ? result.data : []
  const fields = Array.isArray(result.meta?.fields)
    ? result.meta.fields
    : []
  const headerSet = new Set(fields)

  const hasTitle = TITLE_KEYS.some(key => headerSet.has(key))
  const hasStatus = STATUS_KEYS.some(key => headerSet.has(key))
  if (!hasTitle || !hasStatus) {
    throw invalidFile('Uploaded CSV is not a MyVideoGameList game list export')
  }

  const items = rows
    .filter(row => row && typeof row === 'object' && !Array.isArray(row))
    .map(row => ({
      map: buildEntryMap(row),
      forcedStatus: null,
    }))
  return parseEntries(items)
}

function collectJsonItems(node, forcedStatus, out, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 8) return

  if (Array.isArray(node)) {
    for (const entry of node) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue
      const map = buildEntryMap(entry)
      const title = resolveTitle(map)
      const rawStatus = pickText(map, STATUS_KEYS)
      if (title && (rawStatus || forcedStatus)) {
        out.push({
          map,
          forcedStatus: normalizeStatus(rawStatus) || forcedStatus,
        })
        continue
      }
      // An array element may be a wrapper with nested lists.
      collectJsonItems(entry, forcedStatus, out, depth + 1)
    }
    return
  }

  const map = buildEntryMap(node)
  const title = resolveTitle(map)
  const rawStatus = pickText(map, STATUS_KEYS)
  if (title && (rawStatus || forcedStatus)) {
    out.push({
      map,
      forcedStatus: normalizeStatus(rawStatus) || forcedStatus,
    })
    return
  }

  for (const [rawKey, value] of Object.entries(node)) {
    if (!value || typeof value !== 'object') continue
    const keyStatus = normalizeStatus(rawKey)
    collectJsonItems(value, forcedStatus || keyStatus || null, out, depth + 1)
  }
}

function parseJsonExport(text) {
  const cleaned = String(text ?? '').replace(/^\uFEFF/, '')
  let parsed
  try {
    parsed = JSON.parse(cleaned)
  } catch {
    throw invalidFile('Uploaded file is not valid MyVideoGameList JSON')
  }
  if (!parsed || typeof parsed !== 'object') {
    throw invalidFile('Uploaded JSON is not a MyVideoGameList game list export')
  }

  const items = []
  collectJsonItems(parsed, null, items)
  if (items.length === 0) {
    throw invalidFile('Uploaded JSON is not a MyVideoGameList game list export')
  }
  return parseEntries(items)
}

/**
 * Parse a MyVideoGameList CSV or JSON export into Listify game records.
 *
 * @param {Uint8Array|ArrayBuffer} input
 * @returns {{ records: Object[], warnings: string[] }}
 */
export function parseMvglExport(input) {
  const text = decodeUpload(input)
  const trimmed = text.replace(/^\uFEFF/, '').trim()
  if (!trimmed) {
    throw invalidFile('Uploaded MyVideoGameList export file is empty')
  }

  const records = trimmed.startsWith('{') || trimmed.startsWith('[')
    ? parseJsonExport(trimmed)
    : parseCsvExport(trimmed)

  if (records.length === 0) {
    throw createImportError(
      422,
      'MVGL_EMPTY',
      'MyVideoGameList export contains no games to import',
    )
  }

  const warnings = []
  if (records.length > MAX_EXTERNAL_RECORDS) {
    records.length = MAX_EXTERNAL_RECORDS
    warnings.push(MVGL_TRUNCATED_WARNING)
  }

  return {
    records,
    warnings,
  }
}
