#!/usr/bin/env node
/**
 * Fails when a colour literal is written outside the palette.
 *
 *   node scripts/check-tokens.mjs
 *
 * The rule (plans/013, D6): a colour lives in src/landing/styles/01-tokens.css and nowhere else —
 * the light block and the `html[data-theme="dark"]` block are the two places a hex may be typed.
 * Comments are ignored, so prose may name a colour. The markup's inline `--c:` values are category
 * data (they become src/landing/data/categories.js in phase 3) and the UK flag is inline SVG
 * artwork, so this gate covers the stylesheets; index.html is checked once the categories move.
 */
import { readdir, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const dir = resolve('src/landing/styles')
const palette = '01-tokens.css'
const hex = /#[0-9a-fA-F]{3,8}\b/g
const stripComments = css => css.replace(/\/\*[\s\S]*?\*\//g, '')

const files = (await readdir(dir)).filter(name => name.endsWith('.css'))
const problems = []

for (const name of files) {
  if (name === palette) continue
  const css = stripComments(await readFile(join(dir, name), 'utf8'))
  css.split('\n').forEach((line, index) => {
    const found = line.match(hex)
    if (found) problems.push(`${name}:${index + 1}: ${found.join(', ')} — ${line.trim()}`)
  })
}

const tokens = stripComments(await readFile(join(dir, palette), 'utf8'))
if (!/html\[data-theme="dark"\]\s*\{/.test(tokens)) {
  problems.push(`${palette}: the dark theme block is missing`)
}
if (!/:root\s*\{[\s\S]*--p-bg:/.test(tokens)) {
  problems.push(`${palette}: the light palette block is missing`)
}

if (problems.length) {
  console.error('Colour literals belong in src/landing/styles/01-tokens.css only:\n')
  for (const problem of problems) console.error(`  ${problem}`)
  console.error(`\n${problems.length} problem(s).`)
  process.exitCode = 1
} else {
  console.log(`check-tokens: ${files.length - 1} stylesheets clean, palette has both theme blocks`)
}
