import { VALID_CATEGORIES } from '../db/schema.js'
import { authenticate } from '../middleware/authenticate.js'
import {
  listRecords,
  listAllGrouped,
  createRecord,
  updateRecord,
  deleteRecord,
  bulkDeleteRecords,
} from '../services/records.service.js'

const CATEGORY_ENUM = { enum: VALID_CATEGORIES }

const RECORD_BODY_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      maxLength: 500,
    },
    score: {
      type: 'number',
      minimum: 0,
      maximum: 5,
      multipleOf: 0.5,
    },
    liked: { type: 'boolean' },
    label: {
      type: 'string',
      maxLength: 100,
    },
    season: {
      type: ['integer', 'null'],
      minimum: 0,
      maximum: 9999,
    },
    episode: {
      type: ['integer', 'null'],
      minimum: 0,
      maximum: 99999,
    },
  },
  additionalProperties: false,
}

export default async function recordsRoutes(app) {

  // All records routes require authentication
  app.addHook('preHandler', authenticate)

  // ─── GET /api/records — all categories ───────────────────────────────────

  app.get('/', {
    schema: {
      tags: ['Records'],
      summary: 'All records grouped by category',
      description: 'Returns an object keyed by category, each value an array of the user\'s records.',
    },
  }, async (request) => {
    return listAllGrouped(request.user.id)
  })

  // ─── GET /api/records/:category ──────────────────────────────────────────

  app.get('/:category', {
    schema: {
      tags: ['Records'],
      summary: 'Records in one category',
      params: {
        type: 'object',
        required: ['category'],
        properties: { category: CATEGORY_ENUM },
      },
    },
  }, async (request) => {
    return listRecords(request.user.id, request.params.category)
  })

  // ─── POST /api/records/:category ─────────────────────────────────────────

  app.post('/:category', {
    schema: {
      tags: ['Records'],
      summary: 'Create a record',
      params: {
        type: 'object',
        required: ['category'],
        properties: { category: CATEGORY_ENUM },
      },
      body: {
        ...RECORD_BODY_SCHEMA,
        required: ['title', 'label'],
      },
    },
  }, async (request, reply) => {
    const record = await createRecord(
      request.user.id,
      request.params.category,
      request.body,
    )
    return reply.status(201).send(record)
  })

  // ─── PUT /api/records/:id ─────────────────────────────────────────────────

  app.put('/:id', {
    schema: {
      tags: ['Records'],
      summary: 'Update a record',
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
          },
        },
      },
      body: RECORD_BODY_SCHEMA,
    },
  }, async (request, reply) => {
    const updated = await updateRecord(request.user.id, request.params.id, request.body)
    return reply.send(updated)
  })

  // ─── DELETE /api/records/:id ──────────────────────────────────────────────

  app.delete('/:id', {
    schema: {
      tags: ['Records'],
      summary: 'Delete a record',
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
          },
        },
      },
    },
  }, async (request, reply) => {
    const deleted = await deleteRecord(request.user.id, request.params.id)
    if (!deleted) {
      return reply.status(404).send({
        error: 'NOT_FOUND',
        message: 'Record not found',
      })
    }
    return reply.status(204).send()
  })

  // ─── DELETE /api/records — bulk delete ───────────────────────────────────

  app.delete('/', {
    schema: {
      tags: ['Records'],
      summary: 'Bulk delete records',
      body: {
        type: 'object',
        required: ['ids'],
        properties: {
          ids: {
            type: 'array',
            items: {
              type: 'string',
              format: 'uuid',
            },
            minItems: 1,
          },
        },
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    await bulkDeleteRecords(request.user.id, request.body.ids)
    return reply.status(204).send()
  })
}
