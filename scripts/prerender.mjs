import {
  readFile,
  rm,
  writeFile
} from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'

/* Renders the landing once, at build time, into dist/index.html.

   The client build (vite build) writes the shell with an empty <div id="landing">. This script
   builds the same tree again as an SSR bundle, renders it to a string, and puts the markup in
   place, so the shipped page carries the hero, the copy and the FAQ without running JavaScript.
   The browser then hydrates that markup with src/landing/main.js. */

const root = process.cwd()
const ssrDir = resolve(root, 'dist-ssr')
const target = resolve(root, 'dist/index.html')
const marker = '<div id="landing"></div>'

await build({
  publicDir: false,
  logLevel: 'warn',
  build: {
    ssr: 'src/landing/entry-server.js',
    outDir: ssrDir,
    emptyOutDir: true,
  },
})

const { render } = await import(pathToFileURL(resolve(ssrDir, 'entry-server.mjs')).href)
const markup = await render()
const shell = await readFile(target, 'utf8')

/* the point of prerendering is that the copy ships in the HTML; if a section stops rendering,
   the build fails here instead of shipping an empty container to a crawler */
const required = [
  'A personal media tracker for collectors.',
  'Everything in one list.',
  'Public profiles, open to browse.',
  'Can I delete my account and data?',
  'Start a collection you own.',
]
const missing = required.filter(text => !markup.includes(text))
if (missing.length) {
  throw new Error(`prerender: the rendered markup is missing ${missing.map(text => JSON.stringify(text)).join(', ')}`)
}

if (!shell.includes(marker)) {
  throw new Error(`prerender: ${target} has no ${marker} placeholder`)
}

await writeFile(target, shell.replace(marker, `<div id="landing">${markup}</div>`))
await rm(ssrDir, {
  recursive: true,
  force: true
})

console.log(`prerender: ${(markup.length / 1024).toFixed(1)} kB of markup written into dist/index.html`)
