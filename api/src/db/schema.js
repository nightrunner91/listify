import {
  pgTable,
  uuid,
  varchar,
  smallint,
  boolean,
  timestamp,
  index,
  uniqueIndex,
  jsonb,
  real
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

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

// ─── Login Events ────────────────────────────────────────────────────────────

export const loginEvents = pgTable('login_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  ip: varchar('ip', { length: 64 }).notNull(),
  userAgent: varchar('user_agent', { length: 512 }),
  source: varchar('source', { length: 20 }).notNull(), // 'password' | 'google'
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('login_events_user_id_created_at_idx').on(table.userId, table.createdAt.desc()),
  index('login_events_created_at_idx').on(table.createdAt),
])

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

// ─── MCP OAuth 2.1 ──────────────────────────────────────────────────────────

// Registered OAuth clients: CIMD (client_id is an HTTPS URL) and DCR
// (client_id is an `lfy_client_…` id). Public clients only.
export const oauthClients = pgTable('oauth_clients', {
  id: uuid('id').primaryKey().defaultRandom(),
  clientId: varchar('client_id', { length: 500 }).notNull().unique(),
  name: varchar('name', { length: 200 }).notNull(),
  redirectUris: jsonb('redirect_uris').notNull(),
  source: varchar('source', { length: 10 }).notNull(), // 'cimd' | 'dcr'
  metadata: jsonb('metadata').notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
})

// A pending (or resolved) authorization request shown on the consent screen.
export const oauthAuthorizationRequests = pgTable('oauth_authorization_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  requestId: varchar('request_id', { length: 64 }).notNull().unique(),
  clientId: varchar('client_id', { length: 500 }).notNull(),
  redirectUri: varchar('redirect_uri', { length: 2000 }).notNull(),
  state: varchar('state', { length: 1000 }),
  scopes: varchar('scopes', { length: 50 }).notNull(),
  resource: varchar('resource', { length: 500 }).notNull(),
  codeChallenge: varchar('code_challenge', { length: 200 }).notNull(),
  codeChallengeMethod: varchar('code_challenge_method', { length: 10 }).notNull().default('S256'),
  status: varchar('status', { length: 10 }).notNull().default('pending'), // pending | approved | denied | expired
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('oauth_auth_requests_user_id_idx').on(table.userId),
  index('oauth_auth_requests_expires_at_idx').on(table.expiresAt),
])

// Short-lived one-time authorization codes (only sha256 hash stored).
export const oauthAuthorizationCodes = pgTable('oauth_authorization_codes', {
  id: uuid('id').primaryKey().defaultRandom(),
  codeHash: varchar('code_hash', { length: 64 }).notNull().unique(),
  clientId: varchar('client_id', { length: 500 }).notNull(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  redirectUri: varchar('redirect_uri', { length: 2000 }).notNull(),
  scopes: varchar('scopes', { length: 50 }).notNull(),
  resource: varchar('resource', { length: 500 }).notNull(),
  codeChallenge: varchar('code_challenge', { length: 200 }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  consumedAt: timestamp('consumed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('oauth_auth_codes_user_id_idx').on(table.userId),
  index('oauth_auth_codes_expires_at_idx').on(table.expiresAt),
])

// Active connection between a user and an MCP client.
export const oauthGrants = pgTable('oauth_grants', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  clientId: varchar('client_id', { length: 500 }).notNull(),
  scopes: varchar('scopes', { length: 50 }).notNull(),
  resource: varchar('resource', { length: 500 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
}, (table) => [
  index('oauth_grants_user_id_idx').on(table.userId),
  uniqueIndex('oauth_grants_active_unique_idx')
    .on(table.userId, table.clientId, table.resource)
    .where(sql`revoked_at IS NULL`),
])

export const oauthAccessTokens = pgTable('oauth_access_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
  prefix: varchar('prefix', { length: 24 }).notNull(),
  grantId: uuid('grant_id').notNull().references(() => oauthGrants.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  clientId: varchar('client_id', { length: 500 }).notNull(),
  scopes: varchar('scopes', { length: 50 }).notNull(),
  resource: varchar('resource', { length: 500 }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('oauth_access_tokens_grant_id_idx').on(table.grantId),
  index('oauth_access_tokens_user_id_idx').on(table.userId),
  index('oauth_access_tokens_expires_at_idx').on(table.expiresAt),
])

export const oauthRefreshTokens = pgTable('oauth_refresh_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
  grantId: uuid('grant_id').notNull().references(() => oauthGrants.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  clientId: varchar('client_id', { length: 500 }).notNull(),
  scopes: varchar('scopes', { length: 50 }).notNull(),
  resource: varchar('resource', { length: 500 }).notNull(),
  familyId: uuid('family_id').notNull(),
  parentId: uuid('parent_id'),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  rotatedAt: timestamp('rotated_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('oauth_refresh_tokens_grant_id_idx').on(table.grantId),
  index('oauth_refresh_tokens_user_id_idx').on(table.userId),
  index('oauth_refresh_tokens_expires_at_idx').on(table.expiresAt),
])
