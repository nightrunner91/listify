import { db } from '../db/index.js'
import {
  records,
  customLists,
  customListRecords,
} from '../db/schema.js'
import { VALID_CATEGORIES } from '../db/schema.js'
import { eq } from 'drizzle-orm'
import { authenticate } from '../middleware/authenticate.js'
import { logActivity } from '../services/activity.service.js'
import {
  buildPreview,
  createImportError,
  dedupeRecords,
  MAX_EXTERNAL_RECORDS,
  sanitizeRecord,
  validateExternalCommitPayload,
  insertRecords,
} from '../services/import.service.js'
import { fetchSteamLibrary } from '../services/steam.service.js'
import { parseLetterboxdZip } from '../services/letterboxd.service.js'
import { parseAppleMusicXml } from '../services/apple-music.service.js'
import { parseSpotifyZip } from '../services/spotify.service.js'
import { parseGoodreadsExport } from '../services/goodreads.service.js'
import { parseStorygraphExport } from '../services/storygraph.service.js'
import { parseMalExport } from '../services/mal.service.js'
import { parseImdbExport } from '../services/imdb.service.js'
import { parseShikimoriExport } from '../services/shikimori.service.js'
import { parseHltbExport } from '../services/hltb.service.js'
import { parseMvglExport } from '../services/mvgl.service.js'
import { fetchMyShowsLibrary } from '../services/myshows.service.js'

async function getExistingRecords(userId) {
  return db.select({
    id: records.id,
    category: records.category,
    title: records.title,
  }).from(records).where(eq(records.userId, userId))
}

function isFileTooLargeError(error) {
  return (
    error?.code === 'FST_REQ_FILE_TOO_LARGE' ||
    error?.code === 'FST_REQ_FILE_TOO_LARGE_ERROR' ||
    error?.statusCode === 413 ||
    error?.constructor?.name === 'RequestFileTooLargeError'
  )
}

/**
 * POST /api/import
 *
 * Accepts the exact JSON format produced by the existing Export button in the Vue app.
 * Wipes the user's current data and replaces it with the imported data.
 *
 * Expected body shape:
 * {
 *   games: [...],
 *   tvshows: [...],
 *   anime: [...],
 *   films: [...],
 *   manga: [...],
 *   books: [...],
 *   music: [...],
 *   customLists: [...],  // optional
 * }
 */
export default async function importRoutes(app) {

  app.post('/import', {
    preHandler: authenticate,
    config: {
      rateLimit: {
        max: 5,
        timeWindow: '1 hour'
      },
    },
    schema: {
      tags: ['Import'],
      summary: 'Bulk import records',
      description: 'Imports a full export (per-category arrays plus optional custom lists). Rate-limited to 5 requests per hour.',
      body: {
        type: 'object',
        properties: {
          games:       { type: 'array' },
          tvshows:     { type: 'array' },
          anime:       { type: 'array' },
          films:       { type: 'array' },
          manga:       { type: 'array' },
          books:       { type: 'array' },
          music:       { type: 'array' },
          customLists: { type: 'array' },
        },
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    const userId = request.user.id
    const body = request.body

    // ── Fetch existing data ─────────────────────────────────────────────────
    const existingRecords = await getExistingRecords(userId)
    const existingCustomLists = await db.select({
      id: customLists.id,
      name: customLists.name
    }).from(customLists).where(eq(customLists.userId, userId))
    const existingCustomListRecords = await db.select({
      id: customListRecords.id,
      listId: customListRecords.listId,
      title: customListRecords.title
    }).from(customListRecords).where(eq(customListRecords.userId, userId))

    // ── Import standard records ─────────────────────────────────────────────
    // Keep native import semantics: case-insensitive dedupe against existing
    // records only (payload duplicates are inserted as before).
    const candidateRecords = []
    for (const category of VALID_CATEGORIES) {
      const items = body[category] ?? []
      for (const item of items) {
        const sanitized = sanitizeRecord(item, category)
        if (sanitized) candidateRecords.push(sanitized)
      }
    }
    const { toAdd: recordsToInsert } = dedupeRecords(candidateRecords, existingRecords, {
      normalize: false,
      dedupePayload: false,
    })

    if (recordsToInsert.length > 0) {
      await insertRecords(recordsToInsert.map(record => ({
        userId,
        ...record,
      })))
    }

    // ── Import custom lists ─────────────────────────────────────────────────
    const rawLists = Array.isArray(body.customLists) ? body.customLists : []
    let importedListCount = 0
    let importedListRecordCount = 0

    for (const rawList of rawLists) {
      if (!rawList.name) continue

      // Check if custom list exists
      let listId = null
      const existingList = existingCustomLists.find(l => l.name.toLowerCase() === String(rawList.name).toLowerCase())

      if (existingList) {
        listId = existingList.id
      } else {
        const [insertedList] = await db
          .insert(customLists)
          .values({
            userId,
            name: String(rawList.name).slice(0, 255),
            createdAt: rawList.createdAt ? new Date(rawList.createdAt) : new Date(),
            updatedAt: rawList.updatedAt ? new Date(rawList.updatedAt) : new Date(),
          })
          .returning()
        listId = insertedList.id
        importedListCount++
      }

      // Get existing records for this list (either from DB if it existed, or empty if new)
      const existingRecordsForList = existingCustomListRecords.filter(r => r.listId === listId)

      const listRecords = Array.isArray(rawList.records) ? rawList.records : []
      const clrToInsert = []
      for (const r of listRecords) {
        if (!r.title) continue

        // Check for duplicate
        const isDuplicate = existingRecordsForList.some(existing =>
          existing.title.toLowerCase() === String(r.title).toLowerCase()
        )

        if (isDuplicate) continue

        clrToInsert.push({
          listId,
          userId,
          title:     String(r.title).slice(0, 500),
          createdAt: r.createdAt ? new Date(r.createdAt) : new Date(),
        })
      }

      if (clrToInsert.length > 0) {
        await db.insert(customListRecords).values(clrToInsert)
        importedListRecordCount += clrToInsert.length
      }
    }

    const totalImported = recordsToInsert.length + importedListCount + importedListRecordCount

    if (totalImported > 0) {
      await logActivity(userId, {
        action: 'collection_imported',
        category: 'system',
        metadata: { count: totalImported }
      })
    }

    return reply.status(200).send({
      imported: {
        records:           recordsToInsert.length,
        customLists:       importedListCount,
        customListRecords: importedListRecordCount,
      },
    })
  })

  // ─── External imports ───────────────────────────────────────────────────────

  app.post('/import/steam/preview', {
    preHandler: authenticate,
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['Import'],
      summary: 'Preview a Steam library import',
      description: 'Resolves a public Steam profile URL, SteamID64 or vanity name, reads the owned and recently played games and returns a normalized preview with duplicates against the current collection.',
      body: {
        type: 'object',
        required: ['profile'],
        properties: {
          profile: {
            type: 'string',
            minLength: 1,
            maxLength: 500,
          },
        },
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    const userId = request.user.id
    const {
      records: importedRecords, warnings
    } = await fetchSteamLibrary(request.body.profile)
    const existingRecords = await getExistingRecords(userId)
    return reply.status(200).send(buildPreview('steam', importedRecords, existingRecords, warnings))
  })

  app.post('/import/letterboxd/preview', {
    preHandler: authenticate,
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['Import'],
      summary: 'Preview a Letterboxd export import',
      description: 'Uploads a Letterboxd ZIP export as multipart/form-data in the `file` field. Reads watched.csv, ratings.csv, watchlist.csv and likes/films.csv in memory and returns a normalized preview.',
    },
  }, async (request, reply) => {
    const userId = request.user.id

    let upload
    try {
      upload = await request.file()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'LETTERBOXD_FILE_TOO_LARGE', 'Letterboxd ZIP file is too large (max 10 MB)')
      }
      throw createImportError(400, 'LETTERBOXD_INVALID_ZIP', 'Could not read the uploaded ZIP file')
    }

    if (!upload) {
      throw createImportError(400, 'LETTERBOXD_INVALID_ZIP', 'ZIP file is required in the "file" field')
    }

    let buffer
    try {
      buffer = await upload.toBuffer()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'LETTERBOXD_FILE_TOO_LARGE', 'Letterboxd ZIP file is too large (max 10 MB)')
      }
      throw createImportError(400, 'LETTERBOXD_INVALID_ZIP', 'Could not read the uploaded ZIP file')
    }
    if (upload.file?.truncated) {
      throw createImportError(413, 'LETTERBOXD_FILE_TOO_LARGE', 'Letterboxd ZIP file is too large (max 10 MB)')
    }

    const {
      records: importedRecords, warnings
    } = parseLetterboxdZip(buffer)
    const existingRecords = await getExistingRecords(userId)
    return reply.status(200).send(buildPreview('letterboxd', importedRecords, existingRecords, warnings))
  })

  app.post('/import/spotify/preview', {
    preHandler: authenticate,
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['Import'],
      summary: 'Preview a Spotify account data import',
      description: 'Uploads a Spotify account data ZIP export as multipart/form-data in the `file` field. Reads YourLibrary.json in memory and returns saved tracks as a normalized preview.',
    },
  }, async (request, reply) => {
    const userId = request.user.id

    let upload
    try {
      upload = await request.file()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'SPOTIFY_FILE_TOO_LARGE', 'Spotify ZIP file is too large (max 10 MB)')
      }
      throw createImportError(400, 'SPOTIFY_INVALID_ZIP', 'Could not read the uploaded ZIP file')
    }

    if (!upload) {
      throw createImportError(400, 'SPOTIFY_INVALID_ZIP', 'ZIP file is required in the "file" field')
    }

    let buffer
    try {
      buffer = await upload.toBuffer()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'SPOTIFY_FILE_TOO_LARGE', 'Spotify ZIP file is too large (max 10 MB)')
      }
      throw createImportError(400, 'SPOTIFY_INVALID_ZIP', 'Could not read the uploaded ZIP file')
    }
    if (upload.file?.truncated) {
      throw createImportError(413, 'SPOTIFY_FILE_TOO_LARGE', 'Spotify ZIP file is too large (max 10 MB)')
    }

    const {
      records: importedRecords, warnings
    } = parseSpotifyZip(buffer)
    const existingRecords = await getExistingRecords(userId)
    return reply.status(200).send(buildPreview('spotify', importedRecords, existingRecords, warnings))
  })

  app.post('/import/apple-music/preview', {
    preHandler: authenticate,
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['Import'],
      summary: 'Preview an Apple Music library XML import',
      description: 'Uploads an Apple Music or iTunes Library XML export as multipart/form-data in the `file` field. Parses music tracks in memory and returns a normalized preview.',
    },
  }, async (request, reply) => {
    const userId = request.user.id

    let upload
    try {
      upload = await request.file()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'APPLE_MUSIC_FILE_TOO_LARGE', 'Apple Music export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'APPLE_MUSIC_INVALID_XML', 'Could not read the uploaded Apple Music export file')
    }

    if (!upload) {
      throw createImportError(400, 'APPLE_MUSIC_INVALID_XML', 'Apple Music export file is required in the "file" field')
    }

    let buffer
    try {
      buffer = await upload.toBuffer()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'APPLE_MUSIC_FILE_TOO_LARGE', 'Apple Music export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'APPLE_MUSIC_INVALID_XML', 'Could not read the uploaded Apple Music export file')
    }
    if (upload.file?.truncated) {
      throw createImportError(413, 'APPLE_MUSIC_FILE_TOO_LARGE', 'Apple Music export file is too large (max 10 MB)')
    }

    const {
      records: importedRecords, warnings
    } = parseAppleMusicXml(buffer)
    const existingRecords = await getExistingRecords(userId)
    return reply.status(200).send(buildPreview('apple_music', importedRecords, existingRecords, warnings))
  })

  app.post('/import/goodreads/preview', {
    preHandler: authenticate,
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['Import'],
      summary: 'Preview a Goodreads CSV export import',
      description: 'Uploads a Goodreads library export CSV as multipart/form-data in the `file` field. Parses books in memory and returns a normalized preview with duplicates against the current collection.',
    },
  }, async (request, reply) => {
    const userId = request.user.id

    let upload
    try {
      upload = await request.file()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'GOODREADS_FILE_TOO_LARGE', 'Goodreads export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'GOODREADS_INVALID_FILE', 'Could not read the uploaded Goodreads export file')
    }

    if (!upload) {
      throw createImportError(400, 'GOODREADS_INVALID_FILE', 'Goodreads export file is required in the "file" field')
    }

    let buffer
    try {
      buffer = await upload.toBuffer()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'GOODREADS_FILE_TOO_LARGE', 'Goodreads export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'GOODREADS_INVALID_FILE', 'Could not read the uploaded Goodreads export file')
    }
    if (upload.file?.truncated) {
      throw createImportError(413, 'GOODREADS_FILE_TOO_LARGE', 'Goodreads export file is too large (max 10 MB)')
    }

    const {
      records: importedRecords, warnings
    } = parseGoodreadsExport(buffer)
    const existingRecords = await getExistingRecords(userId)
    return reply.status(200).send(buildPreview('goodreads', importedRecords, existingRecords, warnings))
  })

  app.post('/import/storygraph/preview', {
    preHandler: authenticate,
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['Import'],
      summary: 'Preview a StoryGraph CSV export import',
      description: 'Uploads a StoryGraph library export CSV as multipart/form-data in the `file` field. Parses books in memory and returns a normalized preview with duplicates against the current collection.',
    },
  }, async (request, reply) => {
    const userId = request.user.id

    let upload
    try {
      upload = await request.file()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'STORYGRAPH_FILE_TOO_LARGE', 'StoryGraph export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'STORYGRAPH_INVALID_FILE', 'Could not read the uploaded StoryGraph export file')
    }

    if (!upload) {
      throw createImportError(400, 'STORYGRAPH_INVALID_FILE', 'StoryGraph export file is required in the "file" field')
    }

    let buffer
    try {
      buffer = await upload.toBuffer()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'STORYGRAPH_FILE_TOO_LARGE', 'StoryGraph export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'STORYGRAPH_INVALID_FILE', 'Could not read the uploaded StoryGraph export file')
    }
    if (upload.file?.truncated) {
      throw createImportError(413, 'STORYGRAPH_FILE_TOO_LARGE', 'StoryGraph export file is too large (max 10 MB)')
    }

    const {
      records: importedRecords, warnings
    } = parseStorygraphExport(buffer)
    const existingRecords = await getExistingRecords(userId)
    return reply.status(200).send(buildPreview('storygraph', importedRecords, existingRecords, warnings))
  })

  app.post('/import/mal/preview', {
    preHandler: authenticate,
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['Import'],
      summary: 'Preview a MyAnimeList export import',
      description: 'Uploads a MyAnimeList XML or .xml.gz export as multipart/form-data in the `file` field. Parses anime and manga entries in memory and returns a normalized preview with duplicates against the current collection.',
    },
  }, async (request, reply) => {
    const userId = request.user.id

    let upload
    try {
      upload = await request.file()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'MAL_FILE_TOO_LARGE', 'MyAnimeList export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'MAL_INVALID_FILE', 'Could not read the uploaded MyAnimeList export file')
    }

    if (!upload) {
      throw createImportError(400, 'MAL_INVALID_FILE', 'MyAnimeList export file is required in the "file" field')
    }

    let buffer
    try {
      buffer = await upload.toBuffer()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'MAL_FILE_TOO_LARGE', 'MyAnimeList export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'MAL_INVALID_FILE', 'Could not read the uploaded MyAnimeList export file')
    }
    if (upload.file?.truncated) {
      throw createImportError(413, 'MAL_FILE_TOO_LARGE', 'MyAnimeList export file is too large (max 10 MB)')
    }

    const {
      records: importedRecords, warnings
    } = parseMalExport(buffer)
    const existingRecords = await getExistingRecords(userId)
    return reply.status(200).send(buildPreview('mal', importedRecords, existingRecords, warnings))
  })

  app.post('/import/imdb/preview', {
    preHandler: authenticate,
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['Import'],
      summary: 'Preview an IMDb CSV export import',
      description: 'Uploads an IMDb ratings or watchlist CSV export as multipart/form-data in the `file` field. Parses films and TV series in memory and returns a normalized preview with duplicates against the current collection.',
    },
  }, async (request, reply) => {
    const userId = request.user.id

    let upload
    try {
      upload = await request.file()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'IMDB_FILE_TOO_LARGE', 'IMDb export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'IMDB_INVALID_FILE', 'Could not read the uploaded IMDb export file')
    }

    if (!upload) {
      throw createImportError(400, 'IMDB_INVALID_FILE', 'IMDb export file is required in the "file" field')
    }

    let buffer
    try {
      buffer = await upload.toBuffer()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'IMDB_FILE_TOO_LARGE', 'IMDb export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'IMDB_INVALID_FILE', 'Could not read the uploaded IMDb export file')
    }
    if (upload.file?.truncated) {
      throw createImportError(413, 'IMDB_FILE_TOO_LARGE', 'IMDb export file is too large (max 10 MB)')
    }

    const {
      records: importedRecords, warnings
    } = parseImdbExport(buffer)
    const existingRecords = await getExistingRecords(userId)
    return reply.status(200).send(buildPreview('imdb', importedRecords, existingRecords, warnings))
  })

  app.post('/import/shikimori/preview', {
    preHandler: authenticate,
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['Import'],
      summary: 'Preview a Shikimori export import',
      description: 'Uploads a Shikimori JSON or MAL-compatible XML export as multipart/form-data in the `file` field. Parses anime and manga entries in memory and returns a normalized preview with duplicates against the current collection.',
    },
  }, async (request, reply) => {
    const userId = request.user.id

    let upload
    try {
      upload = await request.file()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'SHIKIMORI_FILE_TOO_LARGE', 'Shikimori export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'SHIKIMORI_INVALID_FILE', 'Could not read the uploaded Shikimori export file')
    }

    if (!upload) {
      throw createImportError(400, 'SHIKIMORI_INVALID_FILE', 'Shikimori export file is required in the "file" field')
    }

    let buffer
    try {
      buffer = await upload.toBuffer()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'SHIKIMORI_FILE_TOO_LARGE', 'Shikimori export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'SHIKIMORI_INVALID_FILE', 'Could not read the uploaded Shikimori export file')
    }
    if (upload.file?.truncated) {
      throw createImportError(413, 'SHIKIMORI_FILE_TOO_LARGE', 'Shikimori export file is too large (max 10 MB)')
    }

    const {
      records: importedRecords, warnings
    } = parseShikimoriExport(buffer)
    const existingRecords = await getExistingRecords(userId)
    return reply.status(200).send(buildPreview('shikimori', importedRecords, existingRecords, warnings))
  })

  app.post('/import/hltb/preview', {
    preHandler: authenticate,
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['Import'],
      summary: 'Preview a HowLongToBeat CSV export import',
      description: 'Uploads a HowLongToBeat CSV export as multipart/form-data in the `file` field. Parses games in memory and returns a normalized preview with duplicates against the current collection.',
    },
  }, async (request, reply) => {
    const userId = request.user.id

    let upload
    try {
      upload = await request.file()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'HLTB_FILE_TOO_LARGE', 'HowLongToBeat export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'HLTB_INVALID_FILE', 'Could not read the uploaded HowLongToBeat export file')
    }

    if (!upload) {
      throw createImportError(400, 'HLTB_INVALID_FILE', 'HowLongToBeat export file is required in the "file" field')
    }

    let buffer
    try {
      buffer = await upload.toBuffer()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'HLTB_FILE_TOO_LARGE', 'HowLongToBeat export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'HLTB_INVALID_FILE', 'Could not read the uploaded HowLongToBeat export file')
    }
    if (upload.file?.truncated) {
      throw createImportError(413, 'HLTB_FILE_TOO_LARGE', 'HowLongToBeat export file is too large (max 10 MB)')
    }

    const {
      records: importedRecords, warnings
    } = parseHltbExport(buffer)
    const existingRecords = await getExistingRecords(userId)
    return reply.status(200).send(buildPreview('hltb', importedRecords, existingRecords, warnings))
  })

  app.post('/import/mvgl/preview', {
    preHandler: authenticate,
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['Import'],
      summary: 'Preview a MyVideoGameList export import',
      description: 'Uploads a MyVideoGameList CSV or JSON export as multipart/form-data in the `file` field. Parses games in memory and returns a normalized preview with duplicates against the current collection.',
    },
  }, async (request, reply) => {
    const userId = request.user.id

    let upload
    try {
      upload = await request.file()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'MVGL_FILE_TOO_LARGE', 'MyVideoGameList export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'MVGL_INVALID_FILE', 'Could not read the uploaded MyVideoGameList export file')
    }

    if (!upload) {
      throw createImportError(400, 'MVGL_INVALID_FILE', 'MyVideoGameList export file is required in the "file" field')
    }

    let buffer
    try {
      buffer = await upload.toBuffer()
    } catch (error) {
      if (isFileTooLargeError(error)) {
        throw createImportError(413, 'MVGL_FILE_TOO_LARGE', 'MyVideoGameList export file is too large (max 10 MB)')
      }
      throw createImportError(400, 'MVGL_INVALID_FILE', 'Could not read the uploaded MyVideoGameList export file')
    }
    if (upload.file?.truncated) {
      throw createImportError(413, 'MVGL_FILE_TOO_LARGE', 'MyVideoGameList export file is too large (max 10 MB)')
    }

    const {
      records: importedRecords, warnings
    } = parseMvglExport(buffer)
    const existingRecords = await getExistingRecords(userId)
    return reply.status(200).send(buildPreview('mvgl', importedRecords, existingRecords, warnings))
  })

  app.post('/import/myshows/preview', {
    preHandler: authenticate,
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes',
      },
    },
    schema: {
      tags: ['Import'],
      summary: 'Preview a MyShows public profile import',
      description: 'Reads the public MyShows profile by login or profile URL, normalizes TV shows and movies and returns a preview with duplicates against the current collection.',
      body: {
        type: 'object',
        required: ['profile'],
        properties: {
          profile: {
            type: 'string',
            minLength: 1,
            maxLength: 500,
          },
        },
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    const userId = request.user.id
    const {
      records: importedRecords, warnings 
    } = await fetchMyShowsLibrary(
      request.body.profile,
    )
    const existingRecords = await getExistingRecords(userId)
    return reply.status(200).send(buildPreview('myshows', importedRecords, existingRecords, warnings))
  })

  app.post('/import/external/commit', {
    preHandler: authenticate,
    bodyLimit: 5 * 1024 * 1024,
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '1 hour',
      },
    },
    schema: {
      tags: ['Import'],
      summary: 'Commit a previewed external import',
      description: 'Re-validates and deduplicates the normalized records from a Steam, Letterboxd, Spotify, Apple Music, Goodreads, StoryGraph, MyAnimeList, IMDb, Shikimori, HowLongToBeat, MyVideoGameList or MyShows preview, then inserts them in a single transaction and logs a collection_imported activity.',
      body: {
        type: 'object',
        required: ['source', 'records'],
        properties: {
          source: {
            type: 'string',
            enum: ['steam', 'letterboxd', 'spotify', 'apple_music', 'goodreads', 'storygraph', 'mal', 'imdb', 'shikimori', 'hltb', 'mvgl', 'myshows'],
          },
          records: {
            type: 'array',
            maxItems: MAX_EXTERNAL_RECORDS,
          },
        },
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    const userId = request.user.id
    const {
      source, records: rawRecords
    } = request.body
    const validatedRecords = validateExternalCommitPayload(source, rawRecords)

    if (validatedRecords.length === 0) {
      return reply.status(200).send({ imported: { records: 0 } })
    }

    const existingRecords = await getExistingRecords(userId)
    const { toAdd } = dedupeRecords(validatedRecords, existingRecords, {
      normalize: true,
      dedupePayload: true,
    })

    let insertedCount = 0
    if (toAdd.length > 0) {
      const rows = toAdd.map(record => ({
        userId,
        ...record,
      }))
      await db.transaction(async tx => {
        insertedCount = await insertRecords(rows, tx)
      })
      await logActivity(userId, {
        action: 'collection_imported',
        category: 'system',
        metadata: {
          count: insertedCount,
          source
        },
      })
    }

    return reply.status(200).send({ imported: { records: insertedCount } })
  })
}
