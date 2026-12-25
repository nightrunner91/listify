/**
 * IMDb export import service.
 *
 * IMDb exports ratings and the watchlist as separate CSV files. The parser
 * accepts either file, detects its kind from the header row and normalizes
 * films and TV series into Listify records. Episodes, video games and other
 * title types are skipped.
 */
import Papa from 'papaparse'
import {
  createImportError,
  MAX_EXTERNAL_RECORDS,
} from './import.service.js'

export const IMDB_TRUNCATED_WARNING = 'RECORDS_TRUNCATED'

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

const TITLE_TYPE_CATEGORIES = {
  movie: 'films',
  tvmovie: 'films',
  tvseries: 'tvshows',
  tvminiseries: 'tvshows',
}

const RATING_LABELS = {
  films: 'watched',
  tvshows: 'watched_all',
}

function invalidFile(message = 'Uploaded file is not a valid IMDb CSV export') {
  return createImportError(400, 'IMDB_INVALID_FILE', message)
}

function fileTooLarge(message = 'IMDb export file is too large') {
  return createImportError(413, 'IMDB_FILE_TOO_LARGE', message)
}

function parseCsv(text) {
  const cleaned = String(text ?? '').replace(/^\uFEFF/, '')
  const result = Papa.parse(cleaned, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: header => String(header).replace(/^\uFEFF/, '').trim().toLowerCase(),
  })
  return {
    rows: Array.isArray(result.data) ? result.data : [],
    fields: Array.isArray(result.meta?.fields)
      ? result.meta.fields.map(field => String(field).trim().toLowerCase())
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

function detectExportKind(fields) {
  const headers = new Set(fields)
  if (!headers.has('title')) return null
  // Watchlist exports carry Position/Created/Modified; some versions also
  // include an empty "Your Rating" column, so check the watchlist markers first.
  if (headers.has('position') || headers.has('created') || headers.has('modified')) {
    return 'watchlist'
  }
  if (headers.has('your rating') || headers.has('date rated')) return 'ratings'
  return null
}

function parseYear(value) {
  const match = String(value ?? '').trim().match(/^(\d{4})/)
  return match ? match[1] : ''
}

function parseRating(value) {
  const raw = String(value ?? '').trim()
  if (!raw) return 0
  const rating = Number(raw)
  if (!Number.isFinite(rating) || rating < 1 || rating > 10) return 0
  return Math.min(5, Math.max(0.5, Math.round(rating) / 2))
}

function decodeUpload(input) {
  let bytes
  if (input instanceof Uint8Array) bytes = Buffer.from(input)
  else if (input instanceof ArrayBuffer) bytes = Buffer.from(new Uint8Array(input))
  else throw invalidFile()

  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw fileTooLarge('IMDb export file is too large (max 10 MB)')
  }
  if (bytes.byteLength === 0) {
    throw invalidFile('Uploaded IMDb export file is empty')
  }
  if (bytes.includes(0)) {
    throw invalidFile()
  }
  return bytes.toString('utf8')
}

/**
 * Parse an IMDb ratings or watchlist CSV export into Listify film/TV records.
 *
 * @param {Uint8Array|ArrayBuffer} input
 * @returns {{ records: Object[], warnings: string[] }}
 */
export function parseImdbExport(input) {
  const text = decodeUpload(input)
  if (!text.replace(/^\uFEFF/, '').trim()) {
    throw invalidFile('Uploaded IMDb export file is empty')
  }

  const {
    rows, fields 
  } = parseCsv(text)
  const kind = detectExportKind(fields)
  if (!kind) {
    throw invalidFile('Uploaded CSV is not an IMDb ratings or watchlist export')
  }

  let records = []
  for (const row of rows) {
    const title = field(row, 'title').replace(/\s+/g, ' ').trim()
    if (!title) continue

    const category = TITLE_TYPE_CATEGORIES[field(row, 'title type').toLowerCase()]
    if (!category) continue

    const year = parseYear(field(row, 'year'))
    const fullTitle = year ? `${title} (${year})` : title

    if (kind === 'ratings') {
      records.push({
        category,
        title: fullTitle.slice(0, 500),
        label: RATING_LABELS[category],
        score: parseRating(field(row, 'your rating')),
        liked: false,
        season: null,
        episode: null,
      })
    } else {
      records.push({
        category,
        title: fullTitle.slice(0, 500),
        label: 'plan_to_watch',
        score: 0,
        liked: false,
        season: null,
        episode: null,
      })
    }
  }

  if (records.length === 0) {
    throw createImportError(
      422,
      'IMDB_EMPTY',
      'IMDb export contains no films or TV series to import',
    )
  }

  const warnings = []
  if (records.length > MAX_EXTERNAL_RECORDS) {
    records = records.slice(0, MAX_EXTERNAL_RECORDS)
    warnings.push(IMDB_TRUNCATED_WARNING)
  }

  return {
    records,
    warnings,
  }
}
