import {
  mkdir, readFile, rm, writeFile
} from 'node:fs/promises'
import {
  dirname, resolve
} from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'
import {
  SITE_URL, absoluteUrl
} from '../site.config.mjs'
import { faqItems } from '../src/landing/data/faq.mjs'
import { apiOriginFromUrl } from '../csp.mjs'
import {
  LANDING_LOCALES, landingLocaleCodes
} from '../src/landing/locales.mjs'
import { CRAWLER_USER_AGENT_SOURCE } from '../locale-routing.mjs'

/* Renders the landing once per locale, at build time, into dist/index.html and dist/<lang>/index.html,
   and writes the files that have to agree with them: the JSON-LD schema, robots.txt and sitemap.xml.

   The client build (vite build) writes the shell with an empty <div id="landing">. This script
   builds the same tree again as an SSR bundle, renders it to a string for each locale in
   src/landing/locales.mjs, and puts the markup in place, so the shipped page carries the hero, the
   copy and the FAQ without running JavaScript. The browser then hydrates that markup with
   src/landing/main.js, starting from the same locale the page was rendered in.

   The head between <!-- locale-meta --> and <!-- /locale-meta --> and the redirect marker are
   replaced per page: title, description, Open Graph, canonical, the hreflang cluster and the
   first-visit redirect all have to name the same language the markup does. */

const root = process.cwd()
const ssrDir = resolve(root, 'dist-ssr')
const distDir = resolve(root, 'dist')
const target = resolve(distDir, 'index.html')
const marker = '<div id="landing"></div>'
const schemaMarker = '<!-- schemas -->'
const redirectMarker = '<!-- locale-redirect -->'
const metaPattern = /<!-- locale-meta -->[\s\S]*?<!-- \/locale-meta -->/

const escape = value => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')

const readLandingMessages = async code => {
  const file = resolve(root, `src/i18n/locales/${code}.json`)
  const catalog = JSON.parse(await readFile(file, 'utf8'))
  if (!catalog.landing) throw new Error(`prerender: ${file} has no landing namespace`)
  return catalog.landing
}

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
const shell = await readFile(target, 'utf8')

/* the point of prerendering is that the copy ships in the HTML; if a section stops rendering,
   the build fails here instead of shipping an empty container to a crawler. Section ids, not
   copy, so editing a headline cannot break the build. */
const required = [
  'id="hero-h"',
  'id="showcase-h"',
  'id="categories-h"',
  'id="features-h"',
  'id="imports-h"',
  'id="mcp-h"',
  'id="people-h"',
  'id="privacy-h"',
  'id="source-h"',
  'id="faq-h"',
  'id="close-h"',
]

if (!shell.includes(marker)) {
  throw new Error(`prerender: ${target} has no ${marker} placeholder`)
}
if (shell.split(schemaMarker).length !== 2) {
  throw new Error(`prerender: ${target} must carry exactly one ${schemaMarker} marker`)
}
if (!metaPattern.test(shell)) {
  throw new Error(`prerender: ${target} must carry the locale-meta markers`)
}
if (!shell.includes(redirectMarker)) {
  throw new Error(`prerender: ${target} must carry the ${redirectMarker} marker`)
}

const alternates = [
  ...LANDING_LOCALES.map(locale => `<link rel="alternate" hreflang="${locale.code}" href="${SITE_URL}${locale.path}">`),
  `<link rel="alternate" hreflang="x-default" href="${SITE_URL}/">`,
].join('\n  ')

const headFor = (messages, locale) => {
  const url = `${SITE_URL}${locale.path}`
  const title = escape(messages.meta.title)
  const description = escape(messages.meta.description)
  const ogDescription = escape(messages.meta.ogDescription)
  const imageAlt = escape(messages.meta.imageAlt)
  return `<!-- locale-meta -->
  <title>${title}</title>
  <meta name="description" content="${description}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${url}">
  ${alternates}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Listify">
  <meta property="og:locale" content="${escape(messages.meta.ogLocale)}">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${escape(messages.meta.ogTitle)}">
  <meta property="og:description" content="${ogDescription}">
  <meta property="og:image" content="${absoluteUrl('/share.jpg')}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${imageAlt}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escape(messages.meta.ogTitle)}">
  <meta name="twitter:description" content="${ogDescription}">
  <meta name="twitter:image" content="${absoluteUrl('/share.jpg')}">
  <!-- /locale-meta -->`
}

const schemaFor = messages => {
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
        inLanguage: messages.meta.ogLocale.replace('_', '-'),
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${SITE_URL}/#app`,
        name: 'Listify',
        url: `${SITE_URL}/`,
        description: messages.meta.description,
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
        featureList: messages.meta.featureList,
      },
      {
        '@type': 'FAQPage',
        '@id': `${SITE_URL}/#faq`,
        mainEntity: faqItems.map(item => ({
          '@type': 'Question',
          name: messages.faq.items[item.key].question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: messages.faq.items[item.key].answer,
          },
        })),
      },
    ],
  }

  /* `<` is escaped so a stray tag in copy cannot close the script element early. */
  return `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`
}

/* Server-side redirect is the primary path; this head script remains the fallback for static
   hosting and keeps the stored choice in the server-visible cookie. A first visit to the English
   root lands on the visitor's language unless the choice is stored or the visitor is a crawler. */
const redirect = `<script>
(function () {
  try {
    if (location.pathname !== '/') return;
    if (new RegExp(${JSON.stringify(CRAWLER_USER_AGENT_SOURCE)}, 'i').test(navigator.userAgent)) return;
    var supported = ${JSON.stringify(landingLocaleCodes)};
    var stored = null;
    try { stored = localStorage.getItem('ly_i18n_locale'); } catch (e) {}
    var chosen = supported.indexOf(stored) !== -1 ? stored : null;
    if (chosen) {
      try {
        document.cookie = 'ly_i18n_locale=' + encodeURIComponent(chosen) + '; Path=/; Max-Age=31536000; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
      } catch (e) {}
    }
    var lang = chosen;
    if (!lang) {
      var list = navigator.languages || [navigator.language];
      for (var i = 0; i < list.length; i++) {
        var code = (list[i] || '').split(/[-_]/)[0].toLowerCase();
        if (supported.indexOf(code) !== -1) { lang = code; break; }
      }
    }
    if (lang && lang !== 'en') location.replace('/' + lang + '/' + location.hash);
  } catch (e) {}
})();
</script>`

for (const locale of LANDING_LOCALES) {
  const messages = await readLandingMessages(locale.code)
  const markup = await render(locale.code)

  const missing = required.filter(text => !markup.includes(text))
  if (missing.length) {
    throw new Error(`prerender (${locale.code}): the rendered markup is missing ${missing.map(text => JSON.stringify(text)).join(', ')}`)
  }
  if (!messages.meta.imageAlt) {
    throw new Error(`prerender (${locale.code}): landing.meta.imageAlt is missing`)
  }

  const html = shell
    .replace('<html lang="en"', `<html lang="${locale.code}"`)
    .replace(metaPattern, headFor(messages, locale))
    .replace(redirectMarker, redirect)
    .replace(marker, `<div id="landing">${markup}</div>`)
    .replace(schemaMarker, schemaFor(messages))

  const file = resolve(distDir, locale.path.replace(/^\//, ''), 'index.html')
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, html)
  console.log(`prerender: ${locale.code} -> ${file.slice(distDir.length + 1)} (${(markup.length / 1024).toFixed(1)} kB of markup)`)
}

/* The frontend's API origin is baked in at build time (VITE_API_URL); persist it next to the
   static files so server.mjs and vite preview can put the right origin in connect-src without
   needing the build variable in their own environment. */
const cspMeta = { apiOrigin: apiOriginFromUrl(process.env.VITE_API_URL) }
await writeFile(resolve(distDir, 'csp-meta.json'), `${JSON.stringify(cspMeta, null, 2)}\n`)

/* The set of pages meant to be crawled. Public profiles and the directory live on clean URLs
   (/u/:handle, /collections); the directory is listed here, while server.mjs extends the runtime
   sitemap.xml with the public profiles it can read from the API. The cabinet under /cabinet/ stays
   blocked. */
const sitemapEntries = [
  ...LANDING_LOCALES.map(locale => {
    const links = [
      ...LANDING_LOCALES.map(other => `    <xhtml:link rel="alternate" hreflang="${other.code}" href="${SITE_URL}${other.path}" />`),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE_URL}/" />`,
    ].join('\n')
    return `  <url>\n    <loc>${SITE_URL}${locale.path}</loc>\n${links}\n  </url>`
  }),
  `  <url>\n    <loc>${SITE_URL}/collections</loc>\n  </url>`,
].join('\n')

await writeFile(resolve(distDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemapEntries}
</urlset>
`)

await writeFile(resolve(distDir, 'robots.txt'), `User-agent: *
Allow: /
Allow: /collections
Allow: /u/
Disallow: /cabinet/

Sitemap: ${SITE_URL}/sitemap.xml
`)

await rm(ssrDir, {
  recursive: true,
  force: true
})
