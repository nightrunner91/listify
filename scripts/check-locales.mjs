#!/usr/bin/env node
/**
 * Fails when a locale catalog is missing keys the app would render.
 *
 *   node scripts/check-locales.mjs
 *
 * English is the reference. Every locale listed in src/landing/locales.mjs must carry the same
 * `landing` and `errors` namespaces, key for key and with no empty values; a missing key
 * silently falls back to English, which is how a half-translated page or error ships without
 * anyone noticing.
 */
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { LANDING_LOCALES } from '../src/landing/locales.mjs'

const NAMESPACES = ['landing', 'errors']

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

const readCatalog = async code => {
  const file = resolve('src/i18n/locales', `${code}.json`)
  return JSON.parse(await readFile(file, 'utf8'))
}

const flattenNamespace = (catalog, namespace, file) => {
  if (!catalog[namespace]) throw new Error(`${file}: no ${namespace} namespace`)
  return flatten(catalog[namespace])
}

const problems = []

if (!LANDING_LOCALES.some(locale => locale.code === 'en')) {
  problems.push('src/landing/locales.mjs must list en')
}

const referenceCatalog = await readCatalog('en')

for (const namespace of NAMESPACES) {
  const reference = flattenNamespace(referenceCatalog, namespace, 'src/i18n/locales/en.json')

  for (const locale of LANDING_LOCALES) {
    const file = `src/i18n/locales/${locale.code}.json`
    const catalog = await readCatalog(locale.code)
    const messages = flattenNamespace(catalog, namespace, file)

    for (const key of reference.keys()) {
      if (!messages.has(key)) problems.push(`${locale.code}: missing ${namespace}.${key}`)
      else if (typeof messages.get(key) !== 'string' || !messages.get(key).trim()) {
        problems.push(`${locale.code}: empty ${namespace}.${key}`)
      }
    }
    for (const key of messages.keys()) {
      if (!reference.has(key)) problems.push(`${locale.code}: extra ${namespace}.${key}`)
    }
  }
}

if (problems.length) {
  console.error('Locale catalogs must match en key for key:\n')
  for (const problem of problems) console.error(`  ${problem}`)
  console.error(`\n${problems.length} problem(s).`)
  process.exitCode = 1
} else {
  console.log(`check-locales: ${LANDING_LOCALES.length} locale catalogs match en (${NAMESPACES.join(', ')})`)
}
