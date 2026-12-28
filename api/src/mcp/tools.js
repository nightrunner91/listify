import * as z from 'zod/v4'
import { requireScopes } from '@modelcontextprotocol/server'
import { VALID_CATEGORIES } from '../db/schema.js'
import {
  RECORD_LABELS,
  createRecord,
  deleteRecord,
  getRecord,
  getStats,
  isValidLabelForCategory,
  listRecords,
  searchRecords,
  updateRecord,
} from '../services/records.service.js'
import { externalSearch } from '../services/external.service.js'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const categorySchema = z.enum([...VALID_CATEGORIES])
const uuidSchema = z.string().regex(UUID_PATTERN, 'Must be a valid UUID')
const scoreSchema = z.number().min(0).max(5).multipleOf(0.5)
const seasonSchema = z.number().int().min(0).max(9999).nullable()
const episodeSchema = z.number().int().min(0).max(99999).nullable()

const LABEL_HELP = Object.entries(RECORD_LABELS)
  .map(([category, labels]) => `${category}: ${labels.join(', ')}`)
  .join('; ')

const labelSchema = z.string()
  .min(1)
  .max(100)
  .describe(`Status label. Allowed labels by category — ${LABEL_HELP}`)

function jsonResult(data) {
  return {
    content: [{
      type: 'text',
      text: JSON.stringify(data) 
    }],
  }
}

function errorResult(message) {
  return {
    content: [{
      type: 'text',
      text: message 
    }],
    isError: true,
  }
}

function errorMessage(error, fallback) {
  return error instanceof Error && error.message ? error.message : fallback
}

function invalidLabelMessage(category, label) {
  const allowed = RECORD_LABELS[category] || []
  return `Invalid label "${label}" for category "${category}". Allowed labels: ${allowed.join(', ')}`
}

export function registerTools(server, { userId }) {
  server.registerTool('list_records', {
    title: 'List records',
    description: 'List records from the user\'s collection, optionally filtered by category. Returns up to `limit` records (default 50, max 200).',
    inputSchema: z.object({
      category: categorySchema.optional().describe('Media category to filter by'),
      limit: z.number().int().min(1).max(200).optional().describe('Maximum number of records to return (default 50)'),
    }),
    annotations: { readOnlyHint: true },
    scopeChallenge: requireScopes('read'),
  }, async ({
    category, limit 
  }) => {
    try {
      const rows = await listRecords(userId, category ?? null, limit ?? 50)
      return jsonResult(rows)
    } catch (error) {
      return errorResult(errorMessage(error, 'Could not list records'))
    }
  })

  server.registerTool('get_record', {
    title: 'Get record',
    description: 'Get a single record from the user\'s collection by its UUID.',
    inputSchema: z.object({id: uuidSchema.describe('Record UUID'),}),
    annotations: { readOnlyHint: true },
    scopeChallenge: requireScopes('read'),
  }, async ({ id }) => {
    try {
      const record = await getRecord(userId, id)
      if (!record) return errorResult('Record not found')
      return jsonResult(record)
    } catch (error) {
      return errorResult(errorMessage(error, 'Could not get record'))
    }
  })

  server.registerTool('search_records', {
    title: 'Search records',
    description: 'Search the user\'s collection by title (case-insensitive substring), optionally within one category. Returns at most 50 matches.',
    inputSchema: z.object({
      query: z.string().min(1).max(500).describe('Substring to search for in record titles'),
      category: categorySchema.optional().describe('Media category to filter by'),
    }),
    annotations: { readOnlyHint: true },
    scopeChallenge: requireScopes('read'),
  }, async ({
    query, category 
  }) => {
    try {
      const rows = await searchRecords(userId, query, category ?? null)
      return jsonResult(rows)
    } catch (error) {
      return errorResult(errorMessage(error, 'Could not search records'))
    }
  })

  server.registerTool('get_collection_stats', {
    title: 'Get collection stats',
    description: 'Return the total number of records and, per category, the record count, average score and number of liked items.',
    inputSchema: z.object({}),
    annotations: { readOnlyHint: true },
    scopeChallenge: requireScopes('read'),
  }, async () => {
    try {
      const stats = await getStats(userId)
      return jsonResult(stats)
    } catch (error) {
      return errorResult(errorMessage(error, 'Could not load collection stats'))
    }
  })

  server.registerTool('search_external', {
    title: 'Search external catalog',
    description: 'Search external metadata providers (RAWG, TMDB, Jikan, iTunes) for titles in a category.',
    inputSchema: z.object({
      query: z.string().min(1).max(500).describe('Title to search for'),
      category: categorySchema.describe('Media category to search in'),
    }),
    annotations: {
      readOnlyHint: true,
      openWorldHint: true 
    },
    scopeChallenge: requireScopes('read'),
  }, async ({
    query, category 
  }) => {
    try {
      const results = await externalSearch(query, category)
      return jsonResult(results)
    } catch (error) {
      return errorResult(errorMessage(error, 'External search failed'))
    }
  })

  server.registerTool('create_record', {
    title: 'Create record',
    description: `Create a new record in the user's collection. Categories: ${VALID_CATEGORIES.join(', ')}. Allowed labels by category — ${LABEL_HELP}.`,
    inputSchema: z.object({
      category: categorySchema.describe('Media category'),
      title: z.string().min(1).max(500).describe('Title of the media item'),
      label: labelSchema,
      score: scoreSchema.optional().describe('Rating from 0 to 5 in increments of 0.5'),
      liked: z.boolean().optional().describe('Whether the item is a favourite'),
      season: seasonSchema.optional().describe('Current season (TV shows and anime)'),
      episode: episodeSchema.optional().describe('Current episode (TV shows and anime)'),
    }),
    annotations: {
      readOnlyHint: false,
      destructiveHint: false 
    },
    scopeChallenge: requireScopes('write'),
  }, async (args) => {
    try {
      if (!isValidLabelForCategory(args.category, args.label)) {
        return errorResult(invalidLabelMessage(args.category, args.label))
      }
      const record = await createRecord(userId, args.category, args)
      return jsonResult(record)
    } catch (error) {
      return errorResult(errorMessage(error, 'Could not create record'))
    }
  })

  server.registerTool('update_record', {
    title: 'Update record',
    description: `Update fields of an existing record by UUID. Only the provided fields are changed; at least one field is required. Allowed labels by category — ${LABEL_HELP}.`,
    inputSchema: z.object({
      id: uuidSchema.describe('Record UUID'),
      title: z.string().min(1).max(500).optional(),
      label: labelSchema.optional(),
      score: scoreSchema.optional(),
      liked: z.boolean().optional(),
      season: seasonSchema.optional(),
      episode: episodeSchema.optional(),
    }),
    annotations: {
      readOnlyHint: false,
      destructiveHint: false 
    },
    scopeChallenge: requireScopes('write'),
  }, async (args) => {
    try {
      const {
        id, ...changes 
      } = args
      if (Object.keys(changes).length === 0) {
        return errorResult('No fields to update')
      }

      const existing = await getRecord(userId, id)
      if (!existing) return errorResult('Record not found')

      if (changes.label !== undefined && !isValidLabelForCategory(existing.category, changes.label)) {
        return errorResult(invalidLabelMessage(existing.category, changes.label))
      }

      const updated = await updateRecord(userId, id, changes)
      return jsonResult(updated)
    } catch (error) {
      return errorResult(errorMessage(error, 'Could not update record'))
    }
  })

  server.registerTool('delete_record', {
    title: 'Delete record',
    description: 'Permanently delete a record by its exact UUID and return the deleted record. Require explicit confirmation from the user before calling this tool and pass the exact record UUID returned by list_records or get_record.',
    inputSchema: z.object({id: uuidSchema.describe('Exact record UUID to delete'),}),
    annotations: {
      readOnlyHint: false,
      destructiveHint: true 
    },
    scopeChallenge: requireScopes('write'),
  }, async ({ id }) => {
    try {
      const existing = await getRecord(userId, id)
      if (!existing) return errorResult('Record not found')
      const deleted = await deleteRecord(userId, id)
      if (!deleted) return errorResult('Record not found')
      return jsonResult(deleted)
    } catch (error) {
      return errorResult(errorMessage(error, 'Could not delete record'))
    }
  })
}
