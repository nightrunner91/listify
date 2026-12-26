#!/usr/bin/env node
/**
 * One-off production maintenance: give the auto-generated test account a
 * human display name and handle. Idempotent; touches only that account.
 */

import { eq, and, ne } from 'drizzle-orm'
import { db } from '../src/db/index.js'
import { users } from '../src/db/schema.js'

const OLD_HANDLE = 'obm3e1m86'
const NEW_USERNAME = 'Misha'
const NEW_HANDLE = 'misha_k'

async function main() {
  const [target] = await db.select().from(users).where(eq(users.handle, OLD_HANDLE)).limit(1)
  if (!target) {
    const [renamed] = await db.select().from(users).where(eq(users.handle, NEW_HANDLE)).limit(1)
    if (renamed) {
      console.log(`[oneoff] already renamed: ${renamed.username} (@${renamed.handle})`)
      return
    }
    throw new Error(`Account @${OLD_HANDLE} not found`)
  }

  const [conflict] = await db.select({ id: users.id }).from(users)
    .where(and(eq(users.handle, NEW_HANDLE), ne(users.id, target.id))).limit(1)
  if (conflict) throw new Error(`Handle @${NEW_HANDLE} is already taken`)

  await db.update(users).set({
    username: NEW_USERNAME,
    handle: NEW_HANDLE,
    updatedAt: new Date(),
  }).where(eq(users.id, target.id))

  console.log(`[oneoff] renamed @${OLD_HANDLE} (${target.username}) to @${NEW_HANDLE} (${NEW_USERNAME})`)
}

main()
  .then(() => process.exit(0))
  .catch(error => {
    console.error('[oneoff] failed:', error)
    process.exit(1)
  })
