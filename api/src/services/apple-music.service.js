/**
 * Apple Music library import service.
 *
 * Reads the XML library exported by the Music app on macOS (File → Library →
 * Export Library) in memory and normalizes music tracks into Listify records.
 */
import {
  XMLParser, XMLValidator
} from 'fast-xml-parser'
import {
  createImportError,
  MAX_EXTERNAL_RECORDS,
} from './import.service.js'

export const APPLE_MUSIC_TRUNCATED_WARNING = 'RECORDS_TRUNCATED'

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

function invalidXml(message = 'Uploaded file is not a valid Apple Music XML export') {
  return createImportError(400, 'APPLE_MUSIC_INVALID_XML', message)
}

function invalidLibrary(message = 'Apple Music library XML does not contain a Tracks section') {
  return createImportError(400, 'APPLE_MUSIC_INVALID_LIBRARY', message)
}

function fileTooLarge(message = 'Apple Music export file is too large (max 10 MB)') {
  return createImportError(413, 'APPLE_MUSIC_FILE_TOO_LARGE', message)
}

function nodeTag(node) {
  if (!node || typeof node !== 'object') return null
  for (const key of Object.keys(node)) {
    if (key !== ':@') return key
  }
  return null
}

function nodeChildren(node) {
  const tag = nodeTag(node)
  if (!tag) return []
  const children = node[tag]
  return Array.isArray(children) ? children : []
}

function nodeText(node) {
  return nodeChildren(node)
    .map(child => {
      if (child && typeof child === 'object' && Object.prototype.hasOwnProperty.call(child, '#text')) {
        return String(child['#text'] ?? '')
      }
      return ''
    })
    .join('')
}

function isContentNode(node) {
  const tag = nodeTag(node)
  return Boolean(tag) && !tag.startsWith('#') && tag !== '?xml' && tag !== '!DOCTYPE'
}

function plistValue(node) {
  const tag = nodeTag(node)
  switch (tag) {
    case 'dict': {
      const children = nodeChildren(node).filter(isContentNode)
      const result = Object.create(null)
      for (let index = 0; index < children.length; index += 2) {
        const keyNode = children[index]
        const valueNode = children[index + 1]
        if (nodeTag(keyNode) !== 'key' || !valueNode) continue
        const key = nodeText(keyNode).trim()
        if (!key) continue
        result[key] = plistValue(valueNode)
      }
      return result
    }
    case 'array':
      return nodeChildren(node)
        .filter(isContentNode)
        .map(value => plistValue(value))
    case 'string':
    case 'date':
    case 'data':
      return nodeText(node)
    case 'integer':
      return Number.parseInt(nodeText(node), 10)
    case 'real':
      return Number.parseFloat(nodeText(node))
    case 'true':
      return true
    case 'false':
      return false
    default:
      return undefined
  }
}

function cleanPart(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim()
}

function parseYear(value) {
  const raw = cleanPart(value)
  if (!/^\d{4}$/.test(raw)) return ''
  return Number(raw) >= 1000 ? raw : ''
}

function parseRating(value) {
  const rating = Number(value)
  if (!Number.isFinite(rating) || rating <= 0) return 0
  const stars = rating / 20
  return Math.min(5, Math.max(0.5, Math.round(stars * 2) / 2))
}

function isMusicTrack(track) {
  if (!track || typeof track !== 'object' || Array.isArray(track)) return false
  if (track.Podcast === true) return false
  if (track['Has Video'] === true) return false

  const kind = cleanPart(track.Kind).toLowerCase()
  if (kind && /(video|movie|podcast|audiobook|audio book|book|pdf|tv show|tv episode|ringtone|voice memo)/.test(kind)) {
    return false
  }

  const mediaKind = cleanPart(track['Media Kind'] ?? track['Media Type']).toLowerCase()
  if (mediaKind && /(video|podcast|audiobook|audio book|book|pdf)/.test(mediaKind)) {
    return false
  }

  return true
}

function trackRecord(track) {
  if (!isMusicTrack(track)) return null

  const name = cleanPart(track.Name)
  if (!name) return null

  const artist = cleanPart(track.Artist) || cleanPart(track['Album Artist'])

  const year = parseYear(track.Year)
  let title = artist ? `${name} - ${artist}` : name
  if (year) title = `${title} (${year})`

  const score = parseRating(track.Rating)
  const liked = track.Loved === true
  const label = liked || score >= 4 ? 'on_repeat' : 'listened_all'

  return {
    category: 'music',
    title: title.slice(0, 500),
    label,
    score,
    liked,
    season: null,
    episode: null,
  }
}

/**
 * Parse an Apple Music / iTunes Library XML plist into normalized music records.
 *
 * Only music tracks from the Tracks section are imported. Tracks rated 4 stars
 * or higher (or Loved) become On Repeat, the rest become Listened All.
 * Playlists, podcasts, videos, audiobooks and PDFs are skipped.
 *
 * @param {Uint8Array|ArrayBuffer} input
 * @returns {{ records: Object[], warnings: string[] }}
 */
export function parseAppleMusicXml(input) {
  let bytes
  if (input instanceof Uint8Array) bytes = Buffer.from(input)
  else if (input instanceof ArrayBuffer) bytes = Buffer.from(new Uint8Array(input))
  else throw invalidXml()

  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw fileTooLarge()
  }
  if (bytes.byteLength === 0) {
    throw invalidXml('Uploaded Apple Music export file is empty')
  }

  const xml = bytes.toString('utf8').replace(/^\uFEFF/, '').trim()
  if (!xml) {
    throw invalidXml('Uploaded Apple Music export file is empty')
  }

  const validation = XMLValidator.validate(xml)
  if (validation !== true) {
    throw invalidXml()
  }

  let parsed
  try {
    parsed = new XMLParser({
      ignoreAttributes: true,
      parseTagValue: false,
      trimValues: true,
      preserveOrder: true,
    }).parse(xml)
  } catch {
    throw invalidXml()
  }

  const plistNode = Array.isArray(parsed)
    ? parsed.find(node => nodeTag(node) === 'plist')
    : null
  if (!plistNode) {
    throw invalidLibrary('Uploaded file is not an Apple Music or iTunes plist library')
  }

  const rootDictNode = nodeChildren(plistNode).find(node => nodeTag(node) === 'dict')
  if (!rootDictNode) {
    throw invalidLibrary()
  }

  const root = plistValue(rootDictNode)
  if (!root || typeof root !== 'object' || Array.isArray(root)) {
    throw invalidLibrary()
  }
  if (!Object.prototype.hasOwnProperty.call(root, 'Tracks')) {
    throw invalidLibrary()
  }
  if (!root.Tracks || typeof root.Tracks !== 'object' || Array.isArray(root.Tracks)) {
    throw invalidLibrary('Tracks section in the Apple Music library XML is not valid')
  }

  const records = []
  for (const track of Object.values(root.Tracks)) {
    const record = trackRecord(track)
    if (record) records.push(record)
  }

  if (records.length === 0) {
    throw createImportError(422, 'APPLE_MUSIC_EMPTY', 'Apple Music library contains no tracks to import')
  }

  const warnings = []
  let limitedRecords = records
  if (limitedRecords.length > MAX_EXTERNAL_RECORDS) {
    limitedRecords = limitedRecords.slice(0, MAX_EXTERNAL_RECORDS)
    warnings.push(APPLE_MUSIC_TRUNCATED_WARNING)
  }

  return {
    records: limitedRecords,
    warnings,
  }
}
