/**
 * The StoryGraph export import service.
 *
 * The StoryGraph exports the whole library as a single CSV file
 * ("Manage Account → Manage Your Data → Export StoryGraph Library").
 * Records are normalized into Listify book records with titles in the same
 * `Title - Author` format used by the iTunes book search. The export has no
 * publication year, so titles have no year suffix.
 */
import Papa from 'papaparse'
import {
  createImportError,
  normalizeScore,
  MAX_EXTERNAL_RECORDS,
} from './import.service.js'

export const STORYGRAPH_TRUNCATED_WARNING = 'RECORDS_TRUNCATED'

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

const DROPPED_STATUSES = new Set([
  'dropped',
  'did not finish',
  'dnf',
  'abandoned',
])

const ON_HOLD_STATUSES = new Set([
  'on hold',
  'paused',
])

const READ_STATUSES = new Set(['read', 'finished'])
const READING_STATUSES = new Set(['currently reading', 'reading', 'in progress'])
const PLAN_STATUSES = new Set(['to read', 'want to read', 'planned'])

// The StoryGraph can append the series to the title, e.g. "Dune (Dune, #1)".
const SERIES_SUFFIX_RE = /\s*\(\s*[^()]*#\d+(?:\.\d+)?(?:\s*[–-]\s*\d+(?:\.\d+)?)?\s*\)\s*$/u

function invalidFile(message = 'Uploaded file is not a valid StoryGraph CSV export') {
  return createImportError(400, 'STORYGRAPH_INVALID_FILE', message)
}

function fileTooLarge(message = 'StoryGraph export file is too large') {
  return createImportError(413, 'STORYGRAPH_FILE_TOO_LARGE', message)
}

function decodeUpload(input) {
  let bytes
  if (input instanceof Uint8Array) bytes = Buffer.from(input)
  else if (input instanceof ArrayBuffer) bytes = Buffer.from(new Uint8Array(input))
  else throw invalidFile()

  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw fileTooLarge('StoryGraph export file is too large (max 10 MB)')
  }
  if (bytes.byteLength === 0) {
    throw invalidFile('Uploaded StoryGraph export file is empty')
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
    .replace(/\s+/g, ' ')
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

function field(row, ...names) {
  if (!row || typeof row !== 'object') return ''
  for (const name of names) {
    const value = row[name]
    if (value !== undefined && value !== null) return String(value).trim()
  }
  return ''
}

function cleanText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

function cleanBookTitle(value) {
  const title = cleanText(value)
  if (!title) return ''
  const withoutSeries = title.replace(SERIES_SUFFIX_RE, '').trim()
  return withoutSeries || title
}

function normalizeStatusToken(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function determineLabel(row) {
  const status = normalizeStatusToken(field(row, 'read status'))

  if (READ_STATUSES.has(status)) return 'read'
  if (READING_STATUSES.has(status)) return 'read_now'
  if (PLAN_STATUSES.has(status)) return 'plan_to_read'
  if (DROPPED_STATUSES.has(status)) return 'dropped'
  if (ON_HOLD_STATUSES.has(status)) return 'on_hold'
  return null
}

function parseRating(value) {
  const raw = String(value ?? '').trim().replace(',', '.')
  if (!raw) return 0
  const rating = Number(raw)
  if (!Number.isFinite(rating) || rating <= 0) return 0
  return normalizeScore(rating)
}

/**
 * Build the Listify title in the same shape the iTunes book search produces:
 * `Title - Author`, omitting the author when it is missing. The StoryGraph
 * export has no publication year, so no year suffix is added.
 */
function buildTitle(row) {
  const title = cleanBookTitle(field(row, 'title'))
  if (!title) return ''
  const author = cleanText(field(row, 'authors', 'author'))
  return author ? `${title} - ${author}` : title
}

/**
 * Parse a StoryGraph library CSV export into Listify book records.
 *
 * @param {Uint8Array|ArrayBuffer} input
 * @returns {{ records: Object[], warnings: string[] }}
 */
export function parseStorygraphExport(input) {
  const text = decodeUpload(input)
  if (!text.replace(/^\uFEFF/, '').trim()) {
    throw invalidFile('Uploaded StoryGraph export file is empty')
  }

  const {
    rows, fields
  } = parseCsv(text)
  const headerSet = new Set(fields)
  if (!headerSet.has('title') || !headerSet.has('read status')) {
    throw invalidFile('Uploaded CSV is not a StoryGraph library export')
  }

  let records = []
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue

    const title = buildTitle(row)
    if (!title) continue

    const label = determineLabel(row)
    if (!label) continue

    records.push({
      category: 'books',
      title: title.slice(0, 500),
      label,
      score: parseRating(field(row, 'star rating')),
      liked: false,
      season: null,
      episode: null,
    })
  }

  if (records.length === 0) {
    throw createImportError(
      422,
      'STORYGRAPH_EMPTY',
      'StoryGraph export contains no books to import',
    )
  }

  const warnings = []
  if (records.length > MAX_EXTERNAL_RECORDS) {
    records = records.slice(0, MAX_EXTERNAL_RECORDS)
    warnings.push(STORYGRAPH_TRUNCATED_WARNING)
  }

  return {
    records,
    warnings,
  }
}
