#!/usr/bin/env node
/**
 * Fails when a colour literal is written outside the palette.
 *
 *   node scripts/check-tokens.mjs
 *
 * The rule (plans/013, D6): a colour lives in src/landing/styles/01-tokens.css and nowhere else —
 * the light block and the `html[data-theme="dark"]` block are the two places a hex may be typed.
 * Comments are ignored, so prose may name a colour.
 *
 * Three documented exceptions:
 *   - AppTopBar.vue draws the UK flag as inline SVG, artwork rather than palette;
 *   - index.html names the paper colour once, in <meta name="theme-color">, for the first paint
 *     before the bootstrap can read the token (theme.js keeps it in sync afterwards);
 *   - the category colours are token references in src/landing/data/categories.js.
 */
import {
  readdir, readFile 
} from 'node:fs/promises'
import {
  join, resolve 
} from 'node:path'

const stylesDir = resolve('src/landing/styles')
const palette = '01-tokens.css'
const hex = /#[0-9a-fA-F]{3,8}\b/g
const stripComments = source => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '')

const problems = []

const scan = (label, source) => {
  stripComments(source).split('\n').forEach((line, index) => {
    const found = line.match(hex)
    if (found) problems.push(`${label}:${index + 1}: ${found.join(', ')} — ${line.trim()}`)
  })
}

/* the stylesheets: everything but the palette must stay literal-free */
for (const name of await readdir(stylesDir)) {
  if (!name.endsWith('.css') || name === palette) continue
  scan(name, await readFile(join(stylesDir, name), 'utf8'))
}

/* the templates and the data: the same rule, with the flag's artwork allowed */
const landingDir = resolve('src/landing')
const walk = async directory => {
  const entries = await readdir(directory, { withFileTypes: true })
  return (await Promise.all(entries.map(entry => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? walk(path) : path
  }))).flat()
}
for (const path of await walk(landingDir)) {
  if (!/\.(vue|js)$/.test(path) || path.endsWith('AppTopBar.vue')) continue
  scan(path.slice(landingDir.length + 1), await readFile(path, 'utf8'))
}

/* the page shell: the one first-paint colour */
const shell = (await readFile(resolve('index.html'), 'utf8'))
  .split('\n')
  .filter(line => !line.includes('name="theme-color"'))
  .join('\n')
scan('index.html', shell)

const tokens = stripComments(await readFile(join(stylesDir, palette), 'utf8'))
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
  console.log('check-tokens: palette, stylesheets, templates and shell are clean')
}
