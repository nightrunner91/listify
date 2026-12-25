/**
 * Letterboxd export import service.
 *
 * Reads the ZIP export in memory (never writes to disk), extracts the CSV
 * files we understand and normalizes them into Listify film records.
 */
import { unzipSync } from 'fflate'
import Papa from 'papaparse'
import {
  createImportError,
  normalizeTitle,
  MAX_EXTERNAL_RECORDS,
} from './import.service.js'

export const LETTERBOXD_TRUNCATED_WARNING = 'RECORDS_TRUNCATED'

const MAX_ZIP_BYTES = 10 * 1024 * 1024
const MAX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024
const MAX_ZIP_ENTRIES = 2000

function invalidZip(message = 'Uploaded file is not a valid ZIP archive') {
  return createImportError(400, 'LETTERBOXD_INVALID_ZIP', message)
}

function fileTooLarge(message = 'Letterboxd ZIP file is too large') {
  return createImportError(413, 'LETTERBOXD_FILE_TOO_LARGE', message)
}

function normalizeZipPath(name) {
  return String(name ?? '')
    .replace(/\\/g, '/')
    .replace(/^\.?\//, '')
    .toLowerCase()
}

function classifyEntry(name) {
  const path = normalizeZipPath(name)
  if (!path || path.endsWith('/')) return null

  // Required files are matched by their basename/path anywhere in the archive.
  if (path === 'watched.csv' || path.endsWith('/watched.csv')) return 'watched'
  if (path === 'ratings.csv' || path.endsWith('/ratings.csv')) return 'ratings'
  if (path === 'watchlist.csv' || path.endsWith('/watchlist.csv')) return 'watchlist'
  if (path === 'likes/films.csv' || path.endsWith('/likes/films.csv')) return 'likes'
  return null
}

function depthOf(path) {
  return String(path).split('/').filter(Boolean).length
}

function parseCsv(text) {
  const cleaned = String(text ?? '').replace(/^\uFEFF/, '')
  const result = Papa.parse(cleaned, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: header => String(header).replace(/^\uFEFF/, '').trim().toLowerCase(),
  })
  return Array.isArray(result.data) ? result.data : []
}

function field(row, ...names) {
  if (!row || typeof row !== 'object') return ''
  for (const name of names) {
    const value = row[name]
    if (value !== undefined && value !== null) return String(value).trim()
  }
  return ''
}

function readIdentity(row) {
  const name = field(row, 'name').replace(/\s+/g, ' ').trim()
  if (!name) return null
  const yearRaw = field(row, 'year')
  const year = /^\d{4}$/.test(yearRaw) ? yearRaw : ''
  const title = year ? `${name} (${year})` : name
  const uri = field(row, 'letterboxd uri', 'letterboxd_uri').toLowerCase()
  const fallback = `${normalizeTitle(name)}|${year}`
  return {
    name,
    year,
    title,
    uri,
    fallback,
  }
}

function createFilmIndex() {
  const byUri = new Map()
  const byFallback = new Map()
  const films = []

  function lookup(identity) {
    if (identity.uri && byUri.has(identity.uri)) return byUri.get(identity.uri)
    return byFallback.get(identity.fallback) || null
  }

  function register(identity, film) {
    if (identity.uri) byUri.set(identity.uri, film)
    if (!byFallback.has(identity.fallback)) byFallback.set(identity.fallback, film)
  }

  function findOrCreate(identity, label) {
    let film = lookup(identity)
    if (!film) {
      film = {
        title: identity.title,
        label,
        score: 0,
        liked: false,
      }
      films.push(film)
    }
    register(identity, film)
    return film
  }

  return {
    films,
    lookup,
    register,
    findOrCreate 
  }
}

function parseRating(value) {
  const normalized = String(value ?? '').trim().replace(',', '.')
  if (!normalized) return 0
  const rating = Number(normalized)
  if (!Number.isFinite(rating) || rating < 0.5 || rating > 5) return 0
  return Math.min(5, Math.max(0.5, Math.round(rating * 2) / 2))
}

/**
 * Parse a Letterboxd ZIP export into normalized film records.
 *
 * @param {Uint8Array|ArrayBuffer} input
 * @returns {{ records: Object[], warnings: string[] }}
 */
export function parseLetterboxdZip(input) {
  let bytes
  if (input instanceof Uint8Array) bytes = input
  else if (input instanceof ArrayBuffer) bytes = new Uint8Array(input)
  else throw invalidZip()

  if (bytes.byteLength > MAX_ZIP_BYTES) {
    throw fileTooLarge()
  }

  let entryCount = 0
  let declaredUncompressedSize = 0
  const targetEntries = []

  let unzipped
  try {
    unzipped = unzipSync(bytes, {
      filter(file) {
        entryCount += 1
        if (entryCount > MAX_ZIP_ENTRIES) {
          throw invalidZip('ZIP archive contains too many entries')
        }
        const originalSize = Number(file.originalSize) || 0
        declaredUncompressedSize += originalSize
        if (declaredUncompressedSize > MAX_UNCOMPRESSED_BYTES) {
          throw fileTooLarge('Uncompressed Letterboxd archive is too large')
        }
        const kind = classifyEntry(file.name)
        if (!kind) return false
        targetEntries.push({
          name: file.name,
          kind 
        })
        return true
      },
    })
  } catch (error) {
    if (error?.expose === true) throw error
    throw invalidZip()
  }

  const files = {}
  for (const target of targetEntries) {
    if (!Object.prototype.hasOwnProperty.call(unzipped, target.name)) continue
    const current = files[target.kind]
    if (!current || depthOf(target.name) < depthOf(current.name)) {
      files[target.kind] = target
    }
  }

  if (!files.watched) {
    throw createImportError(
      422,
      'LETTERBOXD_MISSING_WATCHED',
      'ZIP export does not contain watched.csv',
    )
  }

  const decoder = new TextDecoder('utf-8')
  const readRows = kind => {
    const entry = files[kind]
    if (!entry) return []
    const data = unzipped[entry.name]
    if (!data) return []
    return parseCsv(decoder.decode(data))
  }

  const index = createFilmIndex()

  // 1. watched.csv — every row becomes a watched film.
  for (const row of readRows('watched')) {
    const identity = readIdentity(row)
    if (!identity) continue
    const film = index.findOrCreate(identity, 'watched')
    film.label = 'watched'
  }

  // 2. ratings.csv — a rating also implies the film was watched.
  for (const row of readRows('ratings')) {
    const identity = readIdentity(row)
    if (!identity) continue
    const film = index.findOrCreate(identity, 'watched')
    film.label = 'watched'
    const score = parseRating(field(row, 'rating'))
    if (score > 0) film.score = score
  }

  // 3. likes/films.csv — apply likes only to films known to be watched.
  for (const row of readRows('likes')) {
    const identity = readIdentity(row)
    if (!identity) continue
    const film = index.lookup(identity)
    if (film && film.label === 'watched') {
      index.register(identity, film)
      film.liked = true
      continue
    }
    // Keep the URI/fallback registration usable for later files.
    if (film) index.register(identity, film)
  }

  // 4. watchlist.csv — only films not already present as watched/ratings.
  for (const row of readRows('watchlist')) {
    const identity = readIdentity(row)
    if (!identity) continue
    const existing = index.lookup(identity)
    if (existing) continue
    index.findOrCreate(identity, 'plan_to_watch')
  }

  const warnings = []
  let films = index.films
  if (films.length > MAX_EXTERNAL_RECORDS) {
    films = films.slice(0, MAX_EXTERNAL_RECORDS)
    warnings.push(LETTERBOXD_TRUNCATED_WARNING)
  }

  if (films.length === 0) {
    throw createImportError(422, 'LETTERBOXD_EMPTY', 'Letterboxd export contains no films')
  }

  const records = films.map(film => ({
    category: 'films',
    title: film.title.trim().slice(0, 500),
    label: film.label,
    score: film.score,
    liked: film.liked,
    season: null,
    episode: null,
  }))

  return {
    records,
    warnings 
  }
}
