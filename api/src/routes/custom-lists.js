import { db } from '../db/index.js'
import {
  customLists,
  customListRecords,
  users
} from '../db/schema.js'
import {
  eq,
  and,
  sql
} from 'drizzle-orm'
import { authenticate } from '../middleware/authenticate.js'

export default async function customListsRoutes(app) {

  app.addHook('preHandler', authenticate)

  // ─── GET /api/custom-lists ────────────────────────────────────────────────

  app.get('/', {
    schema: {
      tags: ['Custom lists'],
      summary: 'List custom lists',
      description: 'Returns all custom lists of the user with their items.',
    },
  }, async (request) => {
    const userId = request.user.id

    const lists = await db
      .select()
      .from(customLists)
      .where(eq(customLists.userId, userId))

    const listIds = lists.map(l => l.id)

    // Fetch all records for these lists in one query
    let recordRows = []
    if (listIds.length > 0) {
      recordRows = await db
        .select()
        .from(customListRecords)
        .where(eq(customListRecords.userId, userId))
    }

    // Group records by listId
    const recordsByList = {}
    for (const r of recordRows) {
      if (!recordsByList[r.listId]) recordsByList[r.listId] = []
      recordsByList[r.listId].push({
        id: r.id,
        title: r.title,
        createdAt: r.createdAt 
      })
    }

    return lists.map(list => ({
      ...list,
      records: recordsByList[list.id] ?? [],
    }))
  })

  // ─── POST /api/custom-lists ───────────────────────────────────────────────

  app.post('/', {
    schema: {
      tags: ['Custom lists'],
      summary: 'Create a custom list',
      description: 'Creates a list with an auto-generated name ("Custom List #N").',
    },
  }, async (request, reply) => {
    const userId = request.user.id

    // Auto-generate name
    const existing = await db
      .select({ name: customLists.name })
      .from(customLists)
      .where(eq(customLists.userId, userId))

    let maxNum = 0
    for (const { name } of existing) {
      const match = name.match(/Custom List #(\d+)/)
      if (match) maxNum = Math.max(maxNum, parseInt(match[1]))
    }
    const name = `Custom List #${maxNum + 1}`

    const [list] = await db
      .insert(customLists)
      .values({
        userId,
        name 
      })
      .returning()

    return reply.status(201).send({
      ...list,
      records: [] 
    })
  })

  // ─── PATCH /api/custom-lists/:id ──────────────────────────────────────────

  app.patch('/:id', {
    schema: {
      tags: ['Custom lists'],
      summary: 'Update a custom list',
      description: 'Renames a list and/or changes its visibility. A list can only be made public when the profile is public and the list has at least one item.',
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: {
            type: 'string',
            format: 'uuid' 
          } 
        },
      },
      body: {
        type: 'object',
        minProperties: 1,
        properties: {
          name: {
            type: 'string',
            minLength: 1,
            maxLength: 255 
          },
          isPublic: { type: 'boolean' },
        },
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    const { id } = request.params
    const {
      name, isPublic
    } = request.body
    const userId = request.user.id

    const [list] = await db
      .select({ id: customLists.id })
      .from(customLists)
      .where(and(eq(customLists.id, id), eq(customLists.userId, userId)))
      .limit(1)

    if (!list) {
      return reply.status(404).send({
        error: 'NOT_FOUND',
        message: 'Custom list not found' 
      })
    }

    if (isPublic === true) {
      const [user] = await db
        .select({ isPublic: users.isPublic })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1)

      if (!user?.isPublic) {
        return reply.status(400).send({
          error: 'PROFILE_PRIVATE',
          message: 'Profile must be public to publish lists'
        })
      }

      const [row] = await db
        .select({ count: sql`count(*)::int` })
        .from(customListRecords)
        .where(and(eq(customListRecords.listId, id), eq(customListRecords.userId, userId)))

      if (!row || row.count === 0) {
        return reply.status(400).send({
          error: 'LIST_EMPTY',
          message: 'List must have at least one item to be published'
        })
      }
    }

    const updates = { updatedAt: new Date() }
    if (name !== undefined) updates.name = name
    if (isPublic !== undefined) updates.isPublic = isPublic

    const [updated] = await db
      .update(customLists)
      .set(updates)
      .where(and(eq(customLists.id, id), eq(customLists.userId, userId)))
      .returning()

    if (!updated) {
      return reply.status(404).send({
        error: 'NOT_FOUND',
        message: 'Custom list not found' 
      })
    }

    return reply.send(updated)
  })

  // ─── DELETE /api/custom-lists/:id ─────────────────────────────────────────

  app.delete('/:id', {
    schema: {
      tags: ['Custom lists'],
      summary: 'Delete a custom list',
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: {
            type: 'string',
            format: 'uuid' 
          } 
        },
      },
    },
  }, async (request, reply) => {
    const { id } = request.params
    const userId = request.user.id

    const [deleted] = await db
      .delete(customLists)
      .where(and(eq(customLists.id, id), eq(customLists.userId, userId)))
      .returning()

    if (!deleted) {
      return reply.status(404).send({
        error: 'NOT_FOUND',
        message: 'Custom list not found' 
      })
    }

    return reply.status(204).send()
  })

  // ─── POST /api/custom-lists/:listId/records ───────────────────────────────

  app.post('/:listId/records', {
    schema: {
      tags: ['Custom lists'],
      summary: 'Add an item to a custom list',
      params: {
        type: 'object',
        required: ['listId'],
        properties: {
          listId: {
            type: 'string',
            format: 'uuid' 
          } 
        },
      },
      body: {
        type: 'object',
        required: ['title'],
        properties: {
          title: {
            type: 'string',
            maxLength: 500 
          } 
        },
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    const { listId } = request.params
    const { title } = request.body
    const userId = request.user.id

    // Verify list belongs to user
    const [list] = await db
      .select({
        id: customLists.id,
        name: customLists.name 
      })
      .from(customLists)
      .where(and(eq(customLists.id, listId), eq(customLists.userId, userId)))
      .limit(1)

    if (!list) {
      return reply.status(404).send({
        error: 'NOT_FOUND',
        message: 'Custom list not found' 
      })
    }

    const [record] = await db
      .insert(customListRecords)
      .values({
        listId,
        userId,
        title 
      })
      .returning()

    // Touch the list updatedAt
    await db
      .update(customLists)
      .set({ updatedAt: new Date() })
      .where(eq(customLists.id, listId))

    return reply.status(201).send(record)
  })

  // ─── PATCH /api/custom-lists/:listId/records/:recordId ───────────────────

  app.patch('/:listId/records/:recordId', {
    schema: {
      tags: ['Custom lists'],
      summary: 'Rename an item in a custom list',
      params: {
        type: 'object',
        required: ['listId', 'recordId'],
        properties: {
          listId:   {
            type: 'string',
            format: 'uuid' 
          },
          recordId: {
            type: 'string',
            format: 'uuid' 
          },
        },
      },
      body: {
        type: 'object',
        required: ['title'],
        properties: {
          title: {
            type: 'string',
            maxLength: 500 
          } 
        },
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    const {
      listId, recordId 
    } = request.params
    const { title } = request.body
    const userId = request.user.id

    // Verify list ownership and get name for log
    const [list] = await db
      .select({
        id: customLists.id,
        name: customLists.name 
      })
      .from(customLists)
      .where(and(eq(customLists.id, listId), eq(customLists.userId, userId)))
      .limit(1)

    if (!list) {
      return reply.status(404).send({
        error: 'NOT_FOUND',
        message: 'Custom list not found' 
      })
    }

    const [updated] = await db
      .update(customListRecords)
      .set({ title })
      .where(
        and(
          eq(customListRecords.id, recordId),
          eq(customListRecords.listId, listId),
          eq(customListRecords.userId, userId),
        )
      )
      .returning()

    if (!updated) {
      return reply.status(404).send({
        error: 'NOT_FOUND',
        message: 'Record not found' 
      })
    }

    // Touch the list updatedAt
    await db
      .update(customLists)
      .set({ updatedAt: new Date() })
      .where(eq(customLists.id, listId))

    return reply.send(updated)
  })

  // ─── DELETE /api/custom-lists/:listId/records/:recordId ──────────────────

  app.delete('/:listId/records/:recordId', {
    schema: {
      tags: ['Custom lists'],
      summary: 'Remove an item from a custom list',
      params: {
        type: 'object',
        required: ['listId', 'recordId'],
        properties: {
          listId:   {
            type: 'string',
            format: 'uuid' 
          },
          recordId: {
            type: 'string',
            format: 'uuid' 
          },
        },
      },
    },
  }, async (request, reply) => {
    const {
      listId, recordId 
    } = request.params
    const userId = request.user.id

    // Verify list ownership to get its name for the log
    const [list] = await db
      .select({
        id: customLists.id,
        name: customLists.name 
      })
      .from(customLists)
      .where(and(eq(customLists.id, listId), eq(customLists.userId, userId)))
      .limit(1)

    if (!list) {
      return reply.status(404).send({
        error: 'NOT_FOUND',
        message: 'Custom list not found' 
      })
    }

    const [deleted] = await db
      .delete(customListRecords)
      .where(
        and(
          eq(customListRecords.id, recordId),
          eq(customListRecords.listId, listId),
          eq(customListRecords.userId, userId),
        )
      )
      .returning()

    if (!deleted) {
      return reply.status(404).send({
        error: 'NOT_FOUND',
        message: 'Record not found' 
      })
    }

    // Touch the list updatedAt
    await db
      .update(customLists)
      .set({ updatedAt: new Date() })
      .where(eq(customLists.id, listId))

    return reply.status(204).send()
  })
}
