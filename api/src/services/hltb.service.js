/**
 * HowLongToBeat export import service.
 *
 * HowLongToBeat exports the game list as a single CSV file
 * ("Options → Manage Game Lists → Export Games List → All Playthrough Data").
 * The file has list-flag columns (Playing, Backlog, Replay, Stalled, custom
 * tabs, Completed, Retired), a 0–100 Review score and timing/date columns that
 * Listify does not import. Rows can repeat the same game for each playthrough,
 * so records are collapsed by normalized title.
 */
import Papa from 'papaparse'
import {
  createImportError,
  MAX_EXTERNAL_RECORDS,
  normalizeTitle,
} from './import.service.js'

export const HLTB_TRUNCATED_WARNING = 'RECORDS_TRUNCATED'

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

// Ordered by priority: the first checked column decides the Listify label.
const STATUS_COLUMNS = [
  ['completed', 'completed'],
  ['replay', 'completed'],
  ['playing', 'playing_now'],
  ['retired', 'dropped'],
  ['stalled', 'on_hold'],
  ['blocked', 'on_hold'],
  ['on hold', 'on_hold'],
  ['backlog', 'plan_to_play'],
]

const STATUS_PRIORITY = [
  'completed',
  'playing_now',
  'dropped',
  'on_hold',
  'plan_to_play',
]

function invalidFile(message = 'Uploaded file is not a valid HowLongToBeat CSV export') {
  return createImportError(400, 'HLTB_INVALID_FILE', message)
}

function fileTooLarge(message = 'HowLongToBeat export file is too large') {
  return createImportError(413, 'HLTB_FILE_TOO_LARGE', message)
}

function decodeUpload(input) {
  let bytes
  if (input instanceof Uint8Array) bytes = Buffer.from(input)
  else if (input instanceof ArrayBuffer) bytes = Buffer.from(new Uint8Array(input))
  else throw invalidFile()

  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw fileTooLarge('HowLongToBeat export file is too large (max 10 MB)')
  }
  if (bytes.byteLength === 0) {
    throw invalidFile('Uploaded HowLongToBeat export file is empty')
  }
  if (bytes.includes(0)) {
    throw invalidFile()
  }
  return bytes.toString('utf8')
}

function normalizeHeader(header) {
  return String(header ?? '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ')
    .trim()
}

function parseCsv(text) {
  const cleaned = String(text ?? '').replace(/^\uFEFF/, '')
  const result = Papa.parse(cleaned, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: normalizeHeader,
  })
  return {
    rows: Array.isArray(result.data) ? result.data : [],
    fields: Array.isArray(result.meta?.fields)
      ? result.meta.fields.map(normalizeHeader)
      : [],
  }
}

function isChecked(value) {
  if (value === undefined || value === null) return false
  const normalized = String(value).trim().toLowerCase()
  return normalized !== '' && normalized !== '0' && normalized !== 'false' && normalized !== '--'
}

function determineLabel(row) {
  for (const [column, label] of STATUS_COLUMNS) {
    if (isChecked(row[column])) return label
  }
  return null
}

function parseReview(value) {
  const raw = String(value ?? '').trim().replace(',', '.')
  if (!raw || raw === '--') return 0
  const review = Number(raw)
  if (!Number.isFinite(review) || review <= 0) return 0
  // HowLongToBeat uses a 0–100 scale; Listify stores 0–5 half-point scores.
  return Math.min(5, Math.max(0.5, Math.round(review / 10) / 2))
}

function cleanTitle(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

function priority(label) {
  const index = STATUS_PRIORITY.indexOf(label)
  return index === -1 ? STATUS_PRIORITY.length : index
}

/**
 * Parse a HowLongToBeat CSV export into Listify game records.
 *
 * @param {Uint8Array|ArrayBuffer} input
 * @returns {{ records: Object[], warnings: string[] }}
 */
export function parseHltbExport(input) {
  const text = decodeUpload(input)
  if (!text.replace(/^\uFEFF/, '').trim()) {
    throw invalidFile('Uploaded HowLongToBeat export file is empty')
  }

  const {
    rows, fields 
  } = parseCsv(text)
  const headerSet = new Set(fields)
  if (!headerSet.has('title')) {
    throw invalidFile('Uploaded CSV is not a HowLongToBeat export')
  }
  if (!STATUS_COLUMNS.some(([column]) => headerSet.has(column))) {
    throw invalidFile('Uploaded CSV is not a HowLongToBeat export')
  }

  const byTitle = new Map()
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue

    const title = cleanTitle(row.title)
    if (!title) continue

    const label = determineLabel(row)
    if (!label) continue

    const score = parseReview(row.review)
    const key = normalizeTitle(title)
    const existing = byTitle.get(key)
    if (!existing) {
      byTitle.set(key, {
        category: 'games',
        title: title.slice(0, 500),
        label,
        score,
        liked: false,
        season: null,
        episode: null,
      })
      continue
    }

    if (priority(label) < priority(existing.label)) {
      existing.label = label
    }
    if (score > existing.score) {
      existing.score = score
    }
  }

  let records = [...byTitle.values()]
  if (records.length === 0) {
    throw createImportError(
      422,
      'HLTB_EMPTY',
      'HowLongToBeat export contains no games to import',
    )
  }

  const warnings = []
  if (records.length > MAX_EXTERNAL_RECORDS) {
    records = records.slice(0, MAX_EXTERNAL_RECORDS)
    warnings.push(HLTB_TRUNCATED_WARNING)
  }

  return {
    records,
    warnings,
  }
}
