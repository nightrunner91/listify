import {
  pgTable,
  uuid,
  varchar,
  smallint,
  boolean,
  timestamp,
  index,
  jsonb,
  real
} from 'drizzle-orm/pg-core'

// ─── Constants ───────────────────────────────────────────────────────────────

export const VALID_CATEGORIES = /** @type {const} */ ([
  'games', 'tvshows', 'films', 'anime', 'manga', 'books', 'music',
])


// ─── Users ───────────────────────────────────────────────────────────────────

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).unique().notNull(),
  password: varchar('password', { length: 255 }),   // null for OAuth-only accounts
  googleId: varchar('google_id', { length: 255 }).unique(), // Google account `sub`
  username: varchar('username', { length: 255 }),
  handle: varchar('handle', { length: 30 }).unique(),
  avatarStyle: varchar('avatar_style', { length: 50 }).notNull().default('adventurer-neutral'),
  avatarSeed: varchar('avatar_seed', { length: 255 }),
  avatarOptions: jsonb('avatar_options').notNull().default({}),
  backgroundColor: varchar('background_color', { length: 50 }).notNull().default('#0AC0C0'),
  isPublic: boolean('is_public').notNull().default(false),
  publicCategories: jsonb('public_categories').notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('users_handle_idx').on(table.handle),
])

// ─── Refresh Tokens ──────────────────────────────────────────────────────────

export const refreshTokens = pgTable('refresh_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: varchar('token_hash', { length: 255 }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

// ─── OAuth Codes ─────────────────────────────────────────────────────────────

// Short-lived one-time codes handed to the SPA after a successful OAuth callback.
export const oauthCodes = pgTable('oauth_codes', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  codeHash: varchar('code_hash', { length: 255 }).notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

// ─── Records ─────────────────────────────────────────────────────────────────


export const records = pgTable('records', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  category: varchar('category', { length: 50 }).notNull(),
  title: varchar('title', { length: 500 }).notNull().default(''),
  score: real('score').notNull().default(0),
  liked: boolean('liked').notNull().default(false),
  label: varchar('label', { length: 100 }).notNull(),
  season: smallint('season'),
  episode: smallint('episode'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

// ─── Custom Lists ─────────────────────────────────────────────────────────────

export const customLists = pgTable('custom_lists', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull().default('Custom List'),
  isPublic: boolean('is_public').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

// ─── Custom List Records ──────────────────────────────────────────────────────

export const customListRecords = pgTable('custom_list_records', {
  id: uuid('id').primaryKey().defaultRandom(),
  listId: uuid('list_id').notNull().references(() => customLists.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 500 }).notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

// ─── User Settings ────────────────────────────────────────────────────────────

export const userSettings = pgTable('user_settings', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  theme: varchar('theme', { length: 10 }).notNull().default('system'),
  locale: varchar('locale', { length: 5 }),
  reduceMotion: boolean('reduce_motion').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

// ─── Activities ───────────────────────────────────────────────────────────────

export const activities = pgTable('activities', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  action: varchar('action', { length: 100 }).notNull(),
  category: varchar('category', { length: 50 }),
  entityId: uuid('entity_id'),
  entityName: varchar('entity_name', { length: 500 }),
  metadata: jsonb('metadata'),
  isDeleted: boolean('is_deleted').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('activities_user_id_idx').on(table.userId),
  index('activities_user_created_at_idx').on(table.userId, table.createdAt.desc()),
])
