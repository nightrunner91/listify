import { authenticate } from '../middleware/authenticate.js'
import {
  getRecentActivities,
  softDeleteActivity,
  restoreActivity,
  restoreActivities,
  purgeSoftDeletedActivities,
  getSoftDeletedActivities
} from '../services/activity.service.js'

const ID_PARAMS_SCHEMA = {
  type: 'object',
  required: ['id'],
  properties: {
    id: {
      type: 'string',
      format: 'uuid'
    }
  },
}

export default async function activitiesRoutes(app) {
  app.addHook('preHandler', authenticate)

  // ─── GET /api/activities — recent activity feed ──────────────────────────

  app.get('/', {
    schema: {
      tags: ['Activities'],
      summary: 'Recent activity feed',
      description: 'Returns recent activities with cursor-based pagination.',
      querystring: {
        type: 'object',
        properties: {
          limit: {
            type: 'integer',
            minimum: 1,
            maximum: 100,
            default: 20
          },
          cursor: {
            type: 'string',
            description: 'ISO timestamp of the last item from the previous page.'
          },
        },
        additionalProperties: true,
      },
    },
  }, async (request) => {
    const userId = request.user.id
    const limit = parseInt(request.query.limit) || 20
    const cursor = request.query.cursor || null

    const result = await getRecentActivities(userId, limit, cursor)
    return result
  })

  // ─── DELETE /api/activities/:id — soft delete ────────────────────────────

  app.delete('/:id', {
    schema: {
      tags: ['Activities'],
      summary: 'Soft-delete an activity',
      description: 'Marks the activity as deleted without removing it from the database.',
      params: ID_PARAMS_SCHEMA,
    },
  }, async (request) => {
    const userId = request.user.id
    const activityId = request.params.id

    await softDeleteActivity(userId, activityId)
    return { success: true }
  })

  // ─── POST /api/activities/:id/restore ────────────────────────────────────

  app.post('/:id/restore', {
    schema: {
      tags: ['Activities'],
      summary: 'Restore a soft-deleted activity',
      params: ID_PARAMS_SCHEMA,
    },
  }, async (request) => {
    const userId = request.user.id
    const activityId = request.params.id

    await restoreActivity(userId, activityId)
    return { success: true }
  })

  // ─── POST /api/activities/restore-batch ──────────────────────────────────

  app.post('/restore-batch', {
    schema: {
      tags: ['Activities'],
      summary: 'Restore several activities',
      body: {
        type: 'object',
        required: ['activityIds'],
        properties: {
          activityIds: {
            type: 'array',
            items: {
              type: 'string',
              format: 'uuid'
            },
            minItems: 1
          },
        },
      },
    },
  }, async (request) => {
    const userId = request.user.id
    const { activityIds } = request.body || {}

    await restoreActivities(userId, activityIds)
    return { success: true }
  })

  // ─── POST /api/activities/purge ──────────────────────────────────────────

  app.post('/purge', {
    schema: {
      tags: ['Activities'],
      summary: 'Purge soft-deleted activities',
      description: 'Permanently deletes all soft-deleted activities of the user.',
    },
  }, async (request) => {
    const userId = request.user.id

    await purgeSoftDeletedActivities(userId)
    return { success: true }
  })

  // ─── GET /api/activities/deleted ─────────────────────────────────────────

  app.get('/deleted', {
    schema: {
      tags: ['Activities'],
      summary: 'List soft-deleted activity IDs',
      description: 'Used by the client to know which records must be restored on page load.',
    },
  }, async (request) => {
    const userId = request.user.id

    const deleted = await getSoftDeletedActivities(userId)
    return { activities: deleted }
  })

  // ─── POST /api/activities/restore-all ────────────────────────────────────

  app.post('/restore-all', {
    schema: {
      tags: ['Activities'],
      summary: 'Restore every soft-deleted activity',
    },
  }, async (request) => {
    const userId = request.user.id

    await restoreActivities(userId, null)
    return { success: true }
  })
}
