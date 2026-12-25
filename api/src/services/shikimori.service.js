/**
 * Shikimori export import service.
 *
 * Shikimori exports anime and manga lists as JSON (an array of user rates) or
 * as MAL-compatible XML. The parser accepts both formats, including gzipped
 * uploads, reads the list in memory and normalizes entries into Listify
 * anime/manga records.
 */
import { gunzipSync } from 'node:zlib'
import {
  XMLParser, XMLValidator
} from 'fast-xml-parser'
import {
  createImportError,
  MAX_EXTERNAL_RECORDS,
} from './import.service.js'

export const SHIKIMORI_TRUNCATED_WARNING = 'RECORDS_TRUNCATED'

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
const MAX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024

const STATUS_MAPS = {
  anime: {
    watching: 'watching_now',
    rewatching: 'watching_now',
    completed: 'watched_all',
    on_hold: 'on_hold',
    dropped: 'dropped',
    planned: 'plan_to_watch',
    plan_to_watch: 'plan_to_watch',
  },
  manga: {
    reading: 'read_now',
    rereading: 'read_now',
    watching: 'read_now',
    rewatching: 'read_now',
    completed: 'read',
    on_hold: 'on_hold',
    dropped: 'dropped',
    planned: 'plan_to_read',
    plan_to_read: 'plan_to_read',
  },
}

function invalidFile(message = 'Uploaded file is not a valid Shikimori export') {
  return createImportError(400, 'SHIKIMORI_INVALID_FILE', message)
}

function fileTooLarge(message = 'Shikimori export file is too large') {
  return createImportError(413, 'SHIKIMORI_FILE_TOO_LARGE', message)
}

function toArray(value) {
  if (value === undefined || value === null) return []
  return Array.isArray(value) ? value : [value]
}

function normalizeStatus(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function normalizeCategory(value) {
  const normalized = String(value ?? '').trim().toLowerCase()
  if (normalized === 'anime') return 'anime'
  if (normalized === 'manga') return 'manga'
  return null
}

function parseScore(value) {
  const raw = String(value ?? '').trim()
  if (!raw) return 0
  const score = Number(raw)
  if (!Number.isFinite(score) || score <= 0) return 0
  return Math.min(5, Math.max(0.5, Math.round(score) / 2))
}

function cleanTitle(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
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
    throw fileTooLarge('Shikimori export file is too large (max 10 MB)')
  }
  if (bytes.byteLength === 0) {
    throw invalidFile('Uploaded Shikimori export file is empty')
  }

  if (!isGzip(bytes)) return bytes

  let unpacked
  try {
    unpacked = gunzipSync(bytes, { maxOutputLength: MAX_UNCOMPRESSED_BYTES })
  } catch (error) {
    if (error?.code === 'ERR_BUFFER_TOO_LARGE') {
      throw fileTooLarge('Uncompressed Shikimori export is too large')
    }
    throw invalidFile('Could not decompress the Shikimori export file')
  }
  if (unpacked.byteLength > MAX_UNCOMPRESSED_BYTES) {
    throw fileTooLarge('Uncompressed Shikimori export is too large')
  }
  return unpacked
}

function jsonFieldValue(item, key) {
  if (!item || typeof item !== 'object') return ''
  const value = item[key]
  if (value === undefined || value === null) return ''
  if (typeof value === 'object') return ''
  return String(value)
}

function jsonTitle(item) {
  const nested = item?.anime && typeof item.anime === 'object'
    ? item.anime
    : item?.manga && typeof item.manga === 'object'
      ? item.manga
      : null

  const candidates = [
    item?.target_title,
    item?.target_title_ru,
    nested?.name,
    nested?.russian,
    item?.title,
    item?.name,
  ]

  for (const candidate of candidates) {
    const title = cleanTitle(candidate)
    if (title) return title
  }
  return ''
}

function inferCategory(item) {
  const explicit = item?.target_type ?? item?.targetType ?? item?.type
  if (explicit !== undefined && explicit !== null && String(explicit).trim() !== '') {
    return normalizeCategory(explicit)
  }
  if (item?.manga && typeof item.manga === 'object') return 'manga'
  if (item?.anime && typeof item.anime === 'object') return 'anime'

  const chapters = Number(item?.chapters)
  const volumes = Number(item?.volumes)
  if (
    (Number.isFinite(chapters) && chapters > 0)
    || (Number.isFinite(volumes) && volumes > 0)
  ) {
    return 'manga'
  }
  return 'anime'
}

function parseJsonEntries(entries) {
  const records = []

  for (const entry of entries) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue

    const category = inferCategory(entry)
    if (!category) continue

    const title = jsonTitle(entry)
    if (!title) continue

    const label = STATUS_MAPS[category][normalizeStatus(
      jsonFieldValue(entry, 'status'),
    )]
    if (!label) continue

    records.push({
      category,
      title: title.slice(0, 500),
      label,
      score: parseScore(jsonFieldValue(entry, 'score')),
      liked: false,
      season: null,
      episode: null,
    })
  }

  return records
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

function parseXmlEntries(entries, category) {
  const statusMap = STATUS_MAPS[category]
  const records = []

  for (const entry of toArray(entries)) {
    if (!entry || typeof entry !== 'object') continue
    const title = cleanTitle(fieldValue(entry, 'series_title'))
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

function parseXmlExport(text) {
  const validation = XMLValidator.validate(text)
  if (validation !== true) {
    throw invalidFile('Uploaded file is not valid Shikimori XML')
  }

  let parsed
  try {
    parsed = new XMLParser({
      ignoreAttributes: true,
      parseTagValue: false,
      trimValues: true,
    }).parse(text)
  } catch {
    throw invalidFile('Uploaded file is not valid Shikimori XML')
  }

  if (!parsed || typeof parsed !== 'object' || !Object.prototype.hasOwnProperty.call(parsed, 'myanimelist')) {
    throw invalidFile('Uploaded file is not a Shikimori export')
  }

  const root = parsed.myanimelist && typeof parsed.myanimelist === 'object'
    ? parsed.myanimelist
    : {}

  return [
    ...parseXmlEntries(root.anime, 'anime'),
    ...parseXmlEntries(root.manga, 'manga'),
  ]
}

function parseJsonExport(text) {
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw invalidFile('Uploaded file is not valid Shikimori JSON')
  }

  if (Array.isArray(parsed)) {
    return parseJsonEntries(parsed)
  }

  if (parsed && typeof parsed === 'object') {
    const hasList = Array.isArray(parsed.anime) || Array.isArray(parsed.manga)
    if (!hasList) {
      throw invalidFile('Uploaded JSON is not a Shikimori export')
    }
    const withType = (entry, targetType) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return entry
      return {
        ...entry,
        target_type: targetType,
      }
    }
    return [
      ...parseJsonEntries(toArray(parsed.anime).map(entry => withType(entry, 'Anime'))),
      ...parseJsonEntries(toArray(parsed.manga).map(entry => withType(entry, 'Manga'))),
    ]
  }

  throw invalidFile('Uploaded JSON is not a Shikimori export')
}

/**
 * Parse a Shikimori JSON or MAL-compatible XML export into Listify records.
 *
 * @param {Uint8Array|ArrayBuffer} input
 * @returns {{ records: Object[], warnings: string[] }}
 */
export function parseShikimoriExport(input) {
  const bytes = decompressUpload(input)
  const text = bytes.toString('utf8').replace(/^\uFEFF/, '').trim()
  if (!text) {
    throw invalidFile('Uploaded Shikimori export file is empty')
  }

  if (bytes.includes(0)) {
    throw invalidFile()
  }

  let records
  if (text.startsWith('<')) {
    records = parseXmlExport(text)
  } else if (text.startsWith('{') || text.startsWith('[')) {
    records = parseJsonExport(text)
  } else {
    throw invalidFile('Uploaded file is not a Shikimori export')
  }

  if (records.length === 0) {
    throw createImportError(
      422,
      'SHIKIMORI_EMPTY',
      'Shikimori export contains no anime or manga to import',
    )
  }

  const warnings = []
  if (records.length > MAX_EXTERNAL_RECORDS) {
    records = records.slice(0, MAX_EXTERNAL_RECORDS)
    warnings.push(SHIKIMORI_TRUNCATED_WARNING)
  }

  return {
    records,
    warnings,
  }
}
