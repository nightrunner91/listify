/**
 * MyAnimeList export import service.
 *
 * MyAnimeList exports anime and manga lists as separate gzip-compressed XML
 * files (`.xml.gz`). The parser accepts both gzipped and plain XML files, reads
 * the list in memory and normalizes entries into Listify anime/manga records.
 */
import { gunzipSync } from 'node:zlib'
import {
  XMLParser, XMLValidator 
} from 'fast-xml-parser'
import {
  createImportError,
  MAX_EXTERNAL_RECORDS,
} from './import.service.js'

export const MAL_TRUNCATED_WARNING = 'RECORDS_TRUNCATED'

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
const MAX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024

const STATUS_MAPS = {
  anime: {
    'watching': 'watching_now',
    'completed': 'watched_all',
    'on hold': 'on_hold',
    'dropped': 'dropped',
    'plan to watch': 'plan_to_watch',
  },
  manga: {
    'reading': 'read_now',
    'completed': 'read',
    'on hold': 'on_hold',
    'dropped': 'dropped',
    'plan to read': 'plan_to_read',
  },
}

function invalidFile(message = 'Uploaded file is not a valid MyAnimeList export') {
  return createImportError(400, 'MAL_INVALID_FILE', message)
}

function fileTooLarge(message = 'MyAnimeList export file is too large') {
  return createImportError(413, 'MAL_FILE_TOO_LARGE', message)
}

function toArray(value) {
  if (value === undefined || value === null) return []
  return Array.isArray(value) ? value : [value]
}

function fieldValue(entry, key) {
  if (!entry || typeof entry !== 'object') return ''
  const value = entry[key]
  if (value === undefined || value === null) return ''
  if (typeof value === 'object') {
    const text = value['#text']
    return text === undefined || text === null ? '' : String(text).trim()
  }
  return String(value).trim()
}

function normalizeStatus(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ')
    .trim()
}

function parseScore(value) {
  const raw = String(value ?? '').trim()
  if (!raw) return 0
  const score = Number(raw)
  if (!Number.isFinite(score) || score <= 0) return 0
  return Math.min(5, Math.max(0.5, Math.round(score) / 2))
}

function isGzip(buffer) {
  return buffer.length >= 2 && buffer[0] === 0x1f && buffer[1] === 0x8b
}

function decompressUpload(input) {
  let bytes
  if (input instanceof Uint8Array) bytes = Buffer.from(input)
  else if (input instanceof ArrayBuffer) bytes = Buffer.from(new Uint8Array(input))
  else throw invalidFile()

  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw fileTooLarge('MyAnimeList export file is too large (max 10 MB)')
  }
  if (bytes.byteLength === 0) {
    throw invalidFile('Uploaded MyAnimeList export file is empty')
  }

  if (!isGzip(bytes)) return bytes

  let unpacked
  try {
    unpacked = gunzipSync(bytes, { maxOutputLength: MAX_UNCOMPRESSED_BYTES })
  } catch (error) {
    if (error?.code === 'ERR_BUFFER_TOO_LARGE') {
      throw fileTooLarge('Uncompressed MyAnimeList export is too large')
    }
    throw invalidFile('Could not decompress the MyAnimeList export file')
  }
  if (unpacked.byteLength > MAX_UNCOMPRESSED_BYTES) {
    throw fileTooLarge('Uncompressed MyAnimeList export is too large')
  }
  return unpacked
}

function parseEntries(entries, category) {
  const statusMap = STATUS_MAPS[category]
  const records = []

  for (const entry of toArray(entries)) {
    if (!entry || typeof entry !== 'object') continue
    const title = fieldValue(entry, 'series_title').replace(/\s+/g, ' ').trim()
    if (!title) continue
    const label = statusMap[normalizeStatus(fieldValue(entry, 'my_status'))]
    if (!label) continue

    records.push({
      category,
      title: title.slice(0, 500),
      label,
      score: parseScore(fieldValue(entry, 'my_score')),
      liked: false,
      season: null,
      episode: null,
    })
  }

  return records
}

/**
 * Parse a MyAnimeList XML or gzip-compressed XML export into Listify records.
 *
 * @param {Uint8Array|ArrayBuffer} input
 * @returns {{ records: Object[], warnings: string[] }}
 */
export function parseMalExport(input) {
  const xmlBuffer = decompressUpload(input)
  const xml = xmlBuffer.toString('utf8').replace(/^\uFEFF/, '').trim()
  if (!xml) {
    throw invalidFile('Uploaded MyAnimeList export file is empty')
  }

  const validation = XMLValidator.validate(xml)
  if (validation !== true) {
    throw invalidFile('Uploaded file is not valid MyAnimeList XML')
  }

  let parsed
  try {
    parsed = new XMLParser({
      ignoreAttributes: true,
      parseTagValue: false,
      trimValues: true,
    }).parse(xml)
  } catch {
    throw invalidFile('Uploaded file is not valid MyAnimeList XML')
  }

  if (!parsed || typeof parsed !== 'object' || !Object.prototype.hasOwnProperty.call(parsed, 'myanimelist')) {
    throw invalidFile('Uploaded file is not a MyAnimeList export')
  }

  const root = parsed.myanimelist && typeof parsed.myanimelist === 'object'
    ? parsed.myanimelist
    : {}

  let records = [
    ...parseEntries(root.anime, 'anime'),
    ...parseEntries(root.manga, 'manga'),
  ]

  if (records.length === 0) {
    throw createImportError(422, 'MAL_EMPTY', 'MyAnimeList export contains no anime or manga to import')
  }

  const warnings = []
  if (records.length > MAX_EXTERNAL_RECORDS) {
    records = records.slice(0, MAX_EXTERNAL_RECORDS)
    warnings.push(MAL_TRUNCATED_WARNING)
  }

  return {
    records,
    warnings,
  }
}
