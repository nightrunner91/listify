import { db } from '../db/index.js'
import {
  users,
  records,
  customLists,
  customListRecords,
  activities,
  VALID_CATEGORIES
} from '../db/schema.js'
import {
  eq,
  and,
  desc,
  not,
  like,
  inArray,
  isNotNull,
  isNull,
  or,
  sql
} from 'drizzle-orm'
import { RESERVED_HANDLES } from './users.js'
import { renderProfileShareImage } from '../services/share-image.service.js'

const publicUserSelect = {
  id: users.id,
  username: users.username,
  handle: users.handle,
  avatarStyle: users.avatarStyle,
  avatarSeed: users.avatarSeed,
  avatarOptions: users.avatarOptions,
  backgroundColor: users.backgroundColor,
  isPublic: users.isPublic,
  publicCategories: users.publicCategories,
  createdAt: users.createdAt,
}

/**
 * Resolve a public profile by handle, full UUID or short UUID prefix.
 * Returns `{ user }` for a public profile or `{ status, body }` describing the error.
 */
async function resolvePublicUser(identifier) {
  const isFullUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(identifier)
  const isShortUuid = !isFullUuid && /^[0-9a-fA-F]{8,}$/.test(identifier)

  let condition
  if (isFullUuid) {
    condition = eq(users.id, identifier)
  } else {
    // Try handle first, then fall back to short UUID prefix (cast uuid → text, then ILIKE)
    const [byHandle] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.handle, identifier.toLowerCase()))
      .limit(1)

    if (byHandle) {
      condition = eq(users.id, byHandle.id)
    } else if (isShortUuid) {
      // Resolve by UUID prefix: CAST(id AS TEXT) ILIKE 'abc12345%'
      condition = sql`CAST(${users.id} AS TEXT) ILIKE ${identifier.toLowerCase() + '%'}`
    } else {
      return {
        status: 404,
        body: {
          error: 'NOT_FOUND',
          message: 'User not found'
        }
      }
    }
  }

  const [user] = await db
    .select(publicUserSelect)
    .from(users)
    .where(condition)
    .limit(1)

  if (!user) {
    return {
      status: 404,
      body: {
        error: 'NOT_FOUND',
        message: 'User not found'
      }
    }
  }

  if (!user.isPublic) {
    return {
      status: 404,
      body: {
        error: 'PROFILE_PRIVATE',
        message: 'This profile is private'
      }
    }
  }

  return { user }
}

/**
 * Public routes — no authentication required.
 * Only exposes data for users who have explicitly enabled public visibility (isPublic = true).
 */
export default async function publicRoutes(app) {

  // ─── GET /api/public/check-handle/:handle ───────────────────────────────

  app.get('/check-handle/:handle', {
    config: {
      rateLimit: {
        max: 60,
        timeWindow: '1 minute',
      },
    },
    schema: {
      tags: ['Public'],
      summary: 'Check handle availability',
      security: [],
      params: {
        type: 'object',
        required: ['handle'],
        properties: {
          handle: {
            type: 'string',
            minLength: 3,
            maxLength: 30,
            pattern: '^[a-zA-Z0-9_-]+$'
          }
        },
      },
    },
  }, async (request, reply) => {
    const handle = request.params.handle.toLowerCase()
    
    if (RESERVED_HANDLES.includes(handle)) {
      return {
        available: false,
        reason: 'reserved' 
      }
    }
    
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.handle, handle)).limit(1)
    if (existing.length > 0) {
      return {
        available: false,
        reason: 'taken' 
      }
    }
    
    return { available: true }
  })

  // ─── GET /api/public/users ────────────────────────────────────────────────

  app.get('/users', {
    config: {
      rateLimit: {
        max: 60,
        timeWindow: '1 minute',
      },
    },
    schema: {
      tags: ['Public'],
      summary: 'Public user directory',
      description: 'Paginated list of users who enabled public visibility.',
      security: [],
      querystring: {
        type: 'object',
        properties: {
          limit: {
            type: 'integer',
            minimum: 1,
            maximum: 50,
            default: 24
          },
          offset: {
            type: 'integer',
            minimum: 0,
            default: 0
          },
        },
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    const { limit = 24, offset = 0 } = request.query

    const lastActivity = db
      .select({
        userId: activities.userId,
        lastActivityAt: sql`max(${activities.createdAt})`.as('last_activity_at'),
      })
      .from(activities)
      .where(eq(activities.isDeleted, false))
      .groupBy(activities.userId)
      .as('last_activity')

    const userRows = await db
      .select({
        id: users.id,
        username: users.username,
        handle: users.handle,
        avatarStyle: users.avatarStyle,
        avatarSeed: users.avatarSeed,
        avatarOptions: users.avatarOptions,
        backgroundColor: users.backgroundColor,
        publicCategories: users.publicCategories,
        createdAt: users.createdAt,
        lastActivityAt: lastActivity.lastActivityAt,
      })
      .from(users)
      .leftJoin(lastActivity, eq(users.id, lastActivity.userId))
      .where(and(eq(users.isPublic, true), isNotNull(users.handle)))
      .orderBy(sql`${lastActivity.lastActivityAt} desc nulls last`, desc(users.createdAt))
      .limit(limit)
      .offset(offset)

    const [totalRow] = await db
      .select({ count: sql`count(*)::int` })
      .from(users)
      .where(and(eq(users.isPublic, true), isNotNull(users.handle)))

    // Aggregate the whole public directory, respecting each profile's chosen public categories.
    const statsRows = await db
      .select({
        category: records.category,
        count: sql`count(*)::int`,
      })
      .from(records)
      .innerJoin(users, eq(records.userId, users.id))
      .where(and(
        eq(users.isPublic, true),
        isNotNull(users.handle),
        sql`${users.publicCategories} @> jsonb_build_array(${records.category})`
      ))
      .groupBy(records.category)

    const statsCategories = Object.fromEntries(VALID_CATEGORIES.map(category => [category, 0]))
    for (const row of statsRows) {
      if (row.category in statsCategories) statsCategories[row.category] = row.count
    }
    const statsTotalRecords = Object.values(statsCategories).reduce((sum, value) => sum + value, 0)

    const ids = userRows.map(row => row.id)
    const emptyCounts = Object.fromEntries(VALID_CATEGORIES.map(category => [category, 0]))
    const countsByUser = new Map()
    const allowedCategoriesByUser = new Map(userRows.map(row => [
      row.id,
      new Set(VALID_CATEGORIES.filter(category => (row.publicCategories ?? []).includes(category))),
    ]))

    if (ids.length > 0) {
      const countRows = await db
        .select({
          userId: records.userId,
          category: records.category,
          count: sql`count(*)::int`,
        })
        .from(records)
        .where(inArray(records.userId, ids))
        .groupBy(records.userId, records.category)

      for (const row of countRows) {
        if (!allowedCategoriesByUser.get(row.userId)?.has(row.category)) continue
        if (!countsByUser.has(row.userId)) {
          countsByUser.set(row.userId, { ...emptyCounts })
        }
        if (row.category in countsByUser.get(row.userId)) {
          countsByUser.get(row.userId)[row.category] = row.count
        }
      }
    }

    return reply.send({
      users: userRows.map(({ publicCategories, ...row }) => {
        const counts = countsByUser.get(row.id) ?? { ...emptyCounts }
        return {
          ...row,
          lastActivityAt: row.lastActivityAt ? new Date(row.lastActivityAt).toISOString() : null,
          counts,
          totalRecords: Object.values(counts).reduce((sum, value) => sum + value, 0),
        }
      }),
      total: totalRow?.count ?? 0,
      stats: {
        totalRecords: statsTotalRecords,
        categories: statsCategories,
      },
      limit,
      offset,
    })
  })

  // ─── GET /api/public/user/:identifier ─────────────────────────────────────

  app.get('/user/:identifier', {
    config: {
      rateLimit: {
        max: 120,
        timeWindow: '1 minute',
      },
    },
    schema: {
      tags: ['Public'],
      summary: 'Public profile',
      description: 'Accepts a handle, a full UUID or a UUID prefix. Returns the profile plus its public records and lists — only when the user opted in.',
      security: [],
      params: {
        type: 'object',
        required: ['identifier'],
        properties: {identifier: {type: 'string',}},
      },
    },
  }, async (request, reply) => {
    const resolved = await resolvePublicUser(request.params.identifier)
    if (!resolved.user) {
      return reply.status(resolved.status).send(resolved.body)
    }
    const { user } = resolved

    const publicCategories = VALID_CATEGORIES.filter(
      category => (user.publicCategories ?? []).includes(category)
    )

    // Fetch records for public categories only
    const recordRows = publicCategories.length > 0
      ? await db
        .select()
        .from(records)
        .where(and(
          eq(records.userId, user.id),
          inArray(records.category, publicCategories),
        ))
      : []

    const groupedRecords = Object.fromEntries(VALID_CATEGORIES.map(c => [c, []]))
    for (const row of recordRows) {
      if (groupedRecords[row.category]) {
        groupedRecords[row.category].push({
          id: row.id,
          title: row.title,
          score: row.score,
          liked: row.liked,
          label: row.label,
          category: row.category,
          season: row.season,
          episode: row.episode,
          createdAt: row.createdAt,
        })
      }
    }

    // Fetch public custom lists with their records (private lists never leave the server)
    const lists = await db
      .select()
      .from(customLists)
      .where(and(eq(customLists.userId, user.id), eq(customLists.isPublic, true)))
      .orderBy(customLists.createdAt)

    const listIds = lists.map(l => l.id)
    let customListRecordRows = []
    if (listIds.length > 0) {
      customListRecordRows = await db
        .select()
        .from(customListRecords)
        .where(inArray(customListRecords.listId, listIds))
        .orderBy(customListRecords.createdAt)
    }

    const recordsByList = {}
    for (const r of customListRecordRows) {
      if (!recordsByList[r.listId]) recordsByList[r.listId] = []
      recordsByList[r.listId].push({
        id: r.id,
        title: r.title,
        createdAt: r.createdAt,
      })
    }

    // Empty public lists are hidden from the profile
    const publicCustomLists = lists
      .map(list => ({
        id: list.id,
        name: list.name,
        createdAt: list.createdAt,
        updatedAt: list.updatedAt,
        records: recordsByList[list.id] ?? [],
      }))
      .filter(list => list.records.length > 0)

    // Fetch latest activities (most recent 10), excluding custom list activities
    // and activities from categories hidden on the public profile
    const activityConditions = [
      eq(activities.userId, user.id),
      not(like(activities.action, 'custom_list_%')),
    ]

    if (publicCategories.length < VALID_CATEGORIES.length) {
      activityConditions.push(or(
        isNull(activities.category),
        inArray(activities.category, [...publicCategories, 'system']),
      ))
    }

    const recentActivities = await db
      .select()
      .from(activities)
      .where(and(...activityConditions))
      .orderBy(desc(activities.createdAt))
      .limit(10)

    return reply.send({
      user: {
        id: user.id,
        username: user.username,
        handle: user.handle,
        avatarStyle: user.avatarStyle,
        avatarSeed: user.avatarSeed,
        avatarOptions: user.avatarOptions,
        backgroundColor: user.backgroundColor,
        createdAt: user.createdAt,
      },
      records: groupedRecords,
      customLists: publicCustomLists,
      activities: recentActivities,
    })
  })

  // ─── GET /api/public/user/:identifier/share.png ────────────────────────────

  app.get('/user/:identifier/share.png', {
    config: {
      rateLimit: {
        max: 120,
        timeWindow: '1 minute',
      },
    },
    schema: {
      tags: ['Public'],
      summary: 'Public profile share image',
      description: 'Renders a 1200×630 PNG card with the user avatar and profile background colour for Open Graph and social previews.',
      security: [],
      params: {
        type: 'object',
        required: ['identifier'],
        properties: {identifier: {type: 'string',}},
      },
    },
  }, async (request, reply) => {
    const resolved = await resolvePublicUser(request.params.identifier)
    if (!resolved.user) {
      return reply.status(resolved.status).send(resolved.body)
    }

    const { png, etag } = renderProfileShareImage(resolved.user)
    const headers = {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600',
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'ETag': etag,
      'X-Content-Type-Options': 'nosniff',
    }

    if (request.headers['if-none-match'] === etag) {
      return reply.code(304).headers(headers).send()
    }

    return reply.headers(headers).send(png)
  })
}
