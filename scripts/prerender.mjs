import {
  readFile,
  rm,
  writeFile
} from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'
import {
  SITE_URL, absoluteUrl 
} from '../site.config.mjs'
import { faqItems } from '../src/landing/data/faq.mjs'

/* Renders the landing once, at build time, into dist/index.html, and writes the files that have to
   agree with it: the JSON-LD schema, robots.txt and sitemap.xml.

   The client build (vite build) writes the shell with an empty <div id="landing">. This script
   builds the same tree again as an SSR bundle, renders it to a string, and puts the markup in
   place, so the shipped page carries the hero, the copy and the FAQ without running JavaScript.
   The browser then hydrates that markup with src/landing/main.js. */

const root = process.cwd()
const ssrDir = resolve(root, 'dist-ssr')
const distDir = resolve(root, 'dist')
const target = resolve(distDir, 'index.html')
const marker = '<div id="landing"></div>'
const schemaMarker = '<!-- schemas -->'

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
   the build fails here instead of shipping an empty container to a crawler. Section ids, not
   copy, so editing a headline cannot break the build. */
const required = [
  'id="hero-h"',
  'id="showcase-h"',
  'id="categories-h"',
  'id="features-h"',
  'id="people-h"',
  'id="privacy-h"',
  'id="source-h"',
  'id="faq-h"',
  'id="close-h"',
]
const missing = required.filter(text => !markup.includes(text))
if (missing.length) {
  throw new Error(`prerender: the rendered markup is missing ${missing.map(text => JSON.stringify(text)).join(', ')}`)
}

if (!shell.includes(marker)) {
  throw new Error(`prerender: ${target} has no ${marker} placeholder`)
}
if (shell.split(schemaMarker).length !== 2) {
  throw new Error(`prerender: ${target} must carry exactly one ${schemaMarker} marker`)
}

const description = 'Keep games, films, TV shows, anime, manga, books and music in one private list, and export the collection as JSON or CSV whenever you want.'

/* One graph, with stable @ids so the app, the site and the publisher point at each other. The FAQ
   comes from the same list the accordion renders. No aggregateRating: the app has no public rating
   data, and inventing one is a spam risk. */
const schema = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: 'Listify',
      url: `${SITE_URL}/`,
      sameAs: ['https://github.com/nightrunner91/listify'],
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: 'Listify',
      inLanguage: 'en',
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${SITE_URL}/#app`,
      name: 'Listify',
      url: `${SITE_URL}/`,
      description,
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Web',
      isAccessibleForFree: true,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      license: 'https://github.com/nightrunner91/listify/blob/main/LICENSE',
      screenshot: absoluteUrl('/listify-preview.png'),
      sameAs: ['https://github.com/nightrunner91/listify'],
      featureList: [
        'Games, films, TV shows, anime, manga, books and music in one list',
        'Search RAWG, TMDB, Jikan and iTunes for a title as you type',
        'Category-specific statuses, a rating and season/episode fields',
        'Custom lists for anything that is not media',
        'Export and import as JSON or CSV',
        'Opt-in read-only public profile',
        'Self-hosting with Docker Compose under AGPL-3.0',
      ],
    },
    {
      '@type': 'FAQPage',
      '@id': `${SITE_URL}/#faq`,
      mainEntity: faqItems.map(item => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    },
  ],
}

/* `<` is escaped so a stray tag in copy cannot close the script element early. */
const schemaTag = `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`
const html = shell
  .replace(marker, `<div id="landing">${markup}</div>`)
  .replace(schemaMarker, schemaTag)

await writeFile(target, html)

/* The single page that is meant to be crawled. Public profiles live under /cabinet/ and stay
   blocked until they get real, server-rendered URLs of their own. */
await writeFile(resolve(distDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
  </url>
</urlset>
`)

await writeFile(resolve(distDir, 'robots.txt'), `User-agent: *
Allow: /
Disallow: /cabinet/

Sitemap: ${SITE_URL}/sitemap.xml
`)

await rm(ssrDir, {
  recursive: true,
  force: true
})

console.log(`prerender: ${(markup.length / 1024).toFixed(1)} kB of markup written into dist/index.html`)
