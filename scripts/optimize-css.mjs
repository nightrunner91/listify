import { createHash } from 'node:crypto'
import {
  readFile, writeFile 
} from 'node:fs/promises'
import { resolve } from 'node:path'
import { transform } from 'esbuild'

/* Post-build CSS pass for the landing.

   The six shared sheets under public/assets are copied to dist untouched: they are shared with the
   cabinet and the demo pages, so they cannot move into the Vite graph. The landing linked all six
   from <head>, which cost seven render-blocking requests and shipped them unminified. This script
   minifies each, concatenates them in the same order (the cascade is the contract), writes one
   content-hashed file and swaps the six <link> tags for it. Nothing else changes. */

const distDir = resolve(process.cwd(), 'dist')
const indexFile = resolve(distDir, 'index.html')

const sheets = [
  '/assets/system.css',
  '/assets/ui/cards.css',
  '/assets/motion/motion.css',
  '/assets/backgrounds/backgrounds.css',
  '/assets/layout/layout.css',
  '/assets/icons/icon.css',
]

const html = await readFile(indexFile, 'utf8')

const tags = sheets.map(href => ({
  href,
  re: new RegExp(`\\s*<link[^>]*rel="stylesheet"[^>]*href="${href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`),
}))

const found = tags.filter(tag => tag.re.test(html))
if (found.length !== tags.length) {
  throw new Error(`optimize-css: expected ${tags.length} landing stylesheets in dist/index.html, found ${found.length}`)
}

const parts = []
let before = 0
let after = 0
for (const { href } of tags) {
  const file = resolve(distDir, href.slice(1))
  const css = await readFile(file, 'utf8')
  const minified = await transform(css, {
    loader: 'css',
    minify: true 
  })
  before += Buffer.byteLength(css)
  after += Buffer.byteLength(minified.code)
  parts.push(minified.code)
}

const bundle = parts.join('\n')
const hash = createHash('sha256').update(bundle).digest('hex').slice(0, 8)
const name = `landing-base.${hash}.css`
await writeFile(resolve(distDir, 'assets', name), bundle)

const first = tags[0]
const link = `<link rel="stylesheet" href="/assets/${name}">`
let out = html.replace(first.re, `\n  ${link}`)
for (const tag of tags.slice(1)) out = out.replace(tag.re, '')

await writeFile(indexFile, out)

const kb = n => `${(n / 1024).toFixed(1)} kB`
console.log(`optimize-css: ${tags.length} sheets -> ${name} (${kb(before)} -> ${kb(after)})`)
