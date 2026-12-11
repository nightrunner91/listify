#!/usr/bin/env node
/**
 * Fails when a landing page would render a key the language does not have.
 *
 *   node scripts/check-locales.mjs
 *
 * English is the reference. Every locale listed in src/landing/locales.mjs must carry the same
 * `landing` namespace, key for key and with no empty values; a missing key silently falls back to
 * English, which is how a half-translated page ships without anyone noticing.
 */
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { LANDING_LOCALES } from '../src/landing/locales.mjs'

const flatten = (value, prefix = '', out = new Map()) => {
  if (Array.isArray(value)) {
    value.forEach((item, index) => flatten(item, `${prefix}.${index}`, out))
    return out
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out)
    }
    return out
  }
  out.set(prefix, value)
  return out
}

const readLanding = async code => {
  const file = resolve('src/i18n/locales', `${code}.json`)
  const catalog = JSON.parse(await readFile(file, 'utf8'))
  if (!catalog.landing) throw new Error(`${file}: no landing namespace`)
  return flatten(catalog.landing)
}

const problems = []
const reference = await readLanding('en')

if (!LANDING_LOCALES.some(locale => locale.code === 'en')) {
  problems.push('src/landing/locales.mjs must list en')
}

for (const locale of LANDING_LOCALES) {
  const messages = await readLanding(locale.code)
  for (const key of reference.keys()) {
    if (!messages.has(key)) problems.push(`${locale.code}: missing landing.${key}`)
    else if (typeof messages.get(key) !== 'string' || !messages.get(key).trim()) {
      problems.push(`${locale.code}: empty landing.${key}`)
    }
  }
  for (const key of messages.keys()) {
    if (!reference.has(key)) problems.push(`${locale.code}: extra landing.${key}`)
  }
}

if (problems.length) {
  console.error('Landing catalogs must match en key for key:\n')
  for (const problem of problems) console.error(`  ${problem}`)
  console.error(`\n${problems.length} problem(s).`)
  process.exitCode = 1
} else {
  console.log(`check-locales: ${LANDING_LOCALES.length} landing catalog(s) match en`)
}
