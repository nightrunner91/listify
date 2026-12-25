/**
 * Spotify account data import service.
 *
 * Reads the ZIP export downloaded from Spotify Account Privacy in memory,
 * extracts YourLibrary.json and normalizes saved tracks into Listify music
 * records.
 */
import { unzipSync } from 'fflate'
import {
  createImportError,
  MAX_EXTERNAL_RECORDS,
} from './import.service.js'

export const SPOTIFY_TRUNCATED_WARNING = 'RECORDS_TRUNCATED'

const MAX_ZIP_BYTES = 10 * 1024 * 1024
const MAX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024
const MAX_ZIP_ENTRIES = 2000
const LIBRARY_FILENAME = 'yourlibrary.json'

function invalidZip(message = 'Uploaded file is not a valid ZIP archive') {
  return createImportError(400, 'SPOTIFY_INVALID_ZIP', message)
}

function invalidLibrary(message = 'YourLibrary.json in the archive is not valid') {
  return createImportError(400, 'SPOTIFY_INVALID_LIBRARY', message)
}

function fileTooLarge(message = 'Spotify ZIP file is too large') {
  return createImportError(413, 'SPOTIFY_FILE_TOO_LARGE', message)
}

function normalizeZipPath(name) {
  return String(name ?? '')
    .replace(/\\/g, '/')
    .replace(/^\.?\//, '')
    .toLowerCase()
}

function isLibraryEntry(name) {
  const path = normalizeZipPath(name)
  if (!path || path.endsWith('/')) return false
  return path === LIBRARY_FILENAME || path.endsWith(`/${LIBRARY_FILENAME}`)
}

function depthOf(path) {
  return String(path).split('/').filter(Boolean).length
}

function cleanPart(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim()
}

function trackTitle(item) {
  if (!item || typeof item !== 'object') return ''
  const track = cleanPart(item.track)
  if (!track) return ''
  const artist = cleanPart(item.artist)
  return (artist ? `${track} - ${artist}` : track).slice(0, 500)
}

/**
 * Parse a Spotify account data ZIP export into normalized music records.
 *
 * Only saved tracks from YourLibrary.json are imported. Saved albums,
 * followed artists, playlists and listening history are ignored.
 *
 * @param {Uint8Array|ArrayBuffer} input
 * @returns {{ records: Object[], warnings: string[] }}
 */
export function parseSpotifyZip(input) {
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
          throw fileTooLarge('Uncompressed Spotify archive is too large')
        }
        if (!isLibraryEntry(file.name)) return false
        targetEntries.push({name: file.name})
        return true
      },
    })
  } catch (error) {
    if (error?.expose === true) throw error
    throw invalidZip()
  }

  const target = targetEntries
    .filter(entry => Object.prototype.hasOwnProperty.call(unzipped, entry.name))
    .sort((a, b) => depthOf(a.name) - depthOf(b.name))[0]

  if (!target) {
    throw createImportError(
      422,
      'SPOTIFY_MISSING_LIBRARY',
      'ZIP export does not contain YourLibrary.json',
    )
  }

  const decoder = new TextDecoder('utf-8')
  let library
  try {
    const text = decoder.decode(unzipped[target.name]).replace(/^\uFEFF/, '')
    library = JSON.parse(text)
  } catch {
    throw invalidLibrary()
  }

  if (!library || typeof library !== 'object' || Array.isArray(library)) {
    throw invalidLibrary()
  }
  if (library.tracks !== undefined && !Array.isArray(library.tracks)) {
    throw invalidLibrary()
  }

  const rawTracks = Array.isArray(library.tracks) ? library.tracks : []
  const records = []
  for (const item of rawTracks) {
    const title = trackTitle(item)
    if (!title) continue
    records.push({
      category: 'music',
      title,
      label: 'on_repeat',
      score: 0,
      liked: true,
      season: null,
      episode: null,
    })
  }

  const warnings = []
  let limitedRecords = records
  if (limitedRecords.length > MAX_EXTERNAL_RECORDS) {
    limitedRecords = limitedRecords.slice(0, MAX_EXTERNAL_RECORDS)
    warnings.push(SPOTIFY_TRUNCATED_WARNING)
  }

  if (limitedRecords.length === 0) {
    throw createImportError(422, 'SPOTIFY_EMPTY', 'Spotify export contains no saved tracks')
  }

  return {
    records: limitedRecords,
    warnings,
  }
}
