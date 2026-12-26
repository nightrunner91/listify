import { db } from '../db/index.js'
import { userSettings } from '../db/schema.js'
import { eq } from 'drizzle-orm'
import { authenticate } from '../middleware/authenticate.js'

const VALID_THEMES = ['light', 'dark', 'system']
const VALID_LOCALES = ['en', 'ru', 'ro', 'uk', 'pl', 'fr', 'es', 'de']

export default async function settingsRoutes(app) {

  app.addHook('preHandler', authenticate)

  // ─── GET /api/settings ────────────────────────────────────────────────────

  app.get('/', {
    schema: {
      tags: ['Settings'],
      summary: 'Get user settings',
      description: 'Returns the stored settings, or defaults (`theme: "system"`, `locale: null`, `reduceMotion: false`) when nothing is saved yet.',
    },
  }, async (request) => {
    const userId = request.user.id

    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1)

    return settings ?? {
      userId,
      theme: 'system',
      locale: null,
      reduceMotion: false,
    }
  })

  // ─── PUT /api/settings ────────────────────────────────────────────────────

  app.put('/', {
    schema: {
      tags: ['Settings'],
      summary: 'Update user settings',
      description: 'Partial update: any subset of theme, locale and reduceMotion.',
      body: {
        type: 'object',
        minProperties: 1,
        properties: {
          theme: {
            type: 'string',
            enum: VALID_THEMES
          },
          locale: {
            type: 'string',
            enum: VALID_LOCALES
          },
          reduceMotion: {
            type: 'boolean'
          },
        },
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    const userId = request.user.id
    const { theme, locale, reduceMotion } = request.body
    const changes = {}

    if (theme !== undefined) changes.theme = theme
    if (locale !== undefined) changes.locale = locale
    if (reduceMotion !== undefined) changes.reduceMotion = reduceMotion

    const [updated] = await db
      .insert(userSettings)
      .values({
        userId,
        ...changes
      })
      .onConflictDoUpdate({
        target: userSettings.userId,
        set: {
          ...changes,
          updatedAt: new Date()
        },
      })
      .returning()

    return reply.send(updated)
  })
}
