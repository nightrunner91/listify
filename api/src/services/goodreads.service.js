/**
 * Goodreads export import service.
 *
 * Goodreads exports the whole library as a single CSV file
 * ("My Books → Tools → Import and export → Export Library").
 * Records are normalized into Listify book records with titles in the same
 * `Title - Author (Year)` format used by the iTunes book search.
 */
import Papa from 'papaparse'
import {
  createImportError,
  normalizeScore,
  MAX_EXTERNAL_RECORDS,
} from './import.service.js'

export const GOODREADS_TRUNCATED_WARNING = 'RECORDS_TRUNCATED'

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

const DROPPED_SHELVES = new Set([
  'dropped',
  'did not finish',
  'dnf',
  'abandoned',
])

const ON_HOLD_SHELVES = new Set([
  'on hold',
  'paused',
])

const READ_SHELVES = new Set(['read'])
const READING_SHELVES = new Set(['currently reading', 'reading'])
const PLAN_SHELVES = new Set(['to read', 'want to read'])

// Goodreads appends the series to the title, e.g. "Dune (Dune, #1)".
const SERIES_SUFFIX_RE = /\s*\(\s*[^()]*#\d+(?:\.\d+)?(?:\s*[–-]\s*\d+(?:\.\d+)?)?\s*\)\s*$/u

function invalidFile(message = 'Uploaded file is not a valid Goodreads CSV export') {
  return createImportError(400, 'GOODREADS_INVALID_FILE', message)
}

function fileTooLarge(message = 'Goodreads export file is too large') {
  return createImportError(413, 'GOODREADS_FILE_TOO_LARGE', message)
}

function decodeUpload(input) {
  let bytes
  if (input instanceof Uint8Array) bytes = Buffer.from(input)
  else if (input instanceof ArrayBuffer) bytes = Buffer.from(new Uint8Array(input))
  else throw invalidFile()

  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw fileTooLarge('Goodreads export file is too large (max 10 MB)')
  }
  if (bytes.byteLength === 0) {
    throw invalidFile('Uploaded Goodreads export file is empty')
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

function normalizeShelfToken(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function splitShelves(value) {
  return String(value ?? '')
    .split(',')
    .map(normalizeShelfToken)
    .filter(Boolean)
}

function determineLabel(row) {
  const exclusive = normalizeShelfToken(field(row, 'exclusive shelf'))
  const shelves = splitShelves(field(row, 'bookshelves'))

  if (exclusive === 'read') return 'read'
  if (DROPPED_SHELVES.has(exclusive) || shelves.some(shelf => DROPPED_SHELVES.has(shelf))) {
    return 'dropped'
  }
  if (ON_HOLD_SHELVES.has(exclusive) || shelves.some(shelf => ON_HOLD_SHELVES.has(shelf))) {
    return 'on_hold'
  }
  if (READING_SHELVES.has(exclusive)) return 'read_now'
  if (PLAN_SHELVES.has(exclusive)) return 'plan_to_read'

  // Custom exclusive shelves are unusual, but still try to recognize them
  // (or the regular shelves when the exclusive value is new to us).
  const allShelves = [exclusive, ...shelves].filter(Boolean)
  if (allShelves.some(shelf => READ_SHELVES.has(shelf))) return 'read'
  if (allShelves.some(shelf => READING_SHELVES.has(shelf))) return 'read_now'
  if (allShelves.some(shelf => PLAN_SHELVES.has(shelf))) return 'plan_to_read'
  return null
}

function parseYear(row) {
  for (const column of ['original publication year', 'year published']) {
    const raw = field(row, column)
    if (/^[1-9]\d{3}$/.test(raw)) return raw
  }
  return ''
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
 * `Title - Author (Year)`, omitting the author/year when they are missing.
 */
function buildTitle(row) {
  const title = cleanBookTitle(field(row, 'title'))
  if (!title) return ''
  const author = cleanText(field(row, 'author')) || cleanText(field(row, 'author l-f'))
  const withAuthor = author ? `${title} - ${author}` : title
  const year = parseYear(row)
  return year ? `${withAuthor} (${year})` : withAuthor
}

/**
 * Parse a Goodreads library CSV export into Listify book records.
 *
 * @param {Uint8Array|ArrayBuffer} input
 * @returns {{ records: Object[], warnings: string[] }}
 */
export function parseGoodreadsExport(input) {
  const text = decodeUpload(input)
  if (!text.replace(/^\uFEFF/, '').trim()) {
    throw invalidFile('Uploaded Goodreads export file is empty')
  }

  const {
    rows, fields
  } = parseCsv(text)
  const headerSet = new Set(fields)
  if (!headerSet.has('title') || (!headerSet.has('exclusive shelf') && !headerSet.has('bookshelves'))) {
    throw invalidFile('Uploaded CSV is not a Goodreads library export')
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
      score: parseRating(field(row, 'my rating')),
      liked: false,
      season: null,
      episode: null,
    })
  }

  if (records.length === 0) {
    throw createImportError(
      422,
      'GOODREADS_EMPTY',
      'Goodreads export contains no books to import',
    )
  }

  const warnings = []
  if (records.length > MAX_EXTERNAL_RECORDS) {
    records = records.slice(0, MAX_EXTERNAL_RECORDS)
    warnings.push(GOODREADS_TRUNCATED_WARNING)
  }

  return {
    records,
    warnings,
  }
}
