import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  SITE_URL, absoluteUrl
} from './site.config.mjs'
import { readBuildApiOrigin } from './csp.mjs'
import { LANDING_LOCALES } from './src/landing/locales.mjs'
import { buildAvatarUrl } from './src/utils/avatar-url.mjs'

/* Server-side metadata for the clean public URLs /u/:handle and /collections.

   The cabinet is still a hash-routed SPA under /cabinet/, but social crawlers and search engines
   need the profile data before JavaScript runs. This module fetches the same public API endpoints
   the pages use, renders a complete <head> (title, description, canonical, Open Graph/Twitter,
   JSON-LD) and injects it into the cabinet shell. The shell itself then boots the SPA on the clean
   URL (the router switches to web history for these paths).

   The module is shared by server.mjs and the Vite dev/preview middleware so all environments serve
   the same metadata. */

const PROJECT_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)))
const CATEGORIES = ['games', 'tvshows', 'films', 'anime', 'manga', 'books', 'music']
const SUPPORTED_LOCALES = LANDING_LOCALES.map(locale => locale.code)
const PUBLIC_HEAD_MARKER = /<!-- public-meta -->[\s\S]*?<!-- \/public-meta -->/
const catalogCache = new Map()

const escapeHtml = value => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;')

const escapeXml = escapeHtml

const interpolate = (template, params = {}) => String(template)
  .replace(/\{(\w+)\}/g, (match, key) => (
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match
  ))

const translate = (catalog, key, params) => {
  const value = key.split('.').reduce((node, part) => node?.[part], catalog)
  if (typeof value !== 'string') return key
  return interpolate(value, params)
}

const formatNumber = (locale, value) => {
  try {
    return new Intl.NumberFormat(locale).format(Number(value) || 0)
  } catch {
    return String(Number(value) || 0)
  }
}

async function loadCatalog(locale) {
  if (!catalogCache.has(locale)) {
    catalogCache.set(locale, (async () => {
      const file = resolve(PROJECT_ROOT, 'src/i18n/locales', `${locale}.json`)
      return JSON.parse(await readFile(file, 'utf8'))
    })())
  }
  return catalogCache.get(locale)
}

function parseCookie(header, name) {
  if (!header) return null
  for (const part of String(header).split(';')) {
    const [rawKey, ...rest] = part.trim().split('=')
    if (rawKey !== name) continue
    try {
      return decodeURIComponent(rest.join('='))
    } catch {
      return rest.join('=')
    }
  }
  return null
}

/** Pick a catalog language from the cookie or Accept-Language, defaulting to English. */
export function resolveLocale({
  acceptLanguage = '', cookie = '' 
} = {}) {
  const stored = parseCookie(cookie, 'ly_i18n_locale')
  if (stored && SUPPORTED_LOCALES.includes(stored)) return stored

  const tags = String(acceptLanguage || '')
    .split(',')
    .map(part => {
      const [tag, ...params] = part.trim().split(';')
      let q = 1
      for (const param of params) {
        const match = param.trim().match(/^q=([0-9.]+)$/i)
        if (match) q = Number(match[1])
      }
      return {
        tag,
        q: Number.isFinite(q) ? q : 0,
      }
    })
    .filter(item => item.tag && item.q > 0)
    .sort((a, b) => b.q - a.q)

  for (const { tag } of tags) {
    const code = tag.trim().toLowerCase().split(/[-_]/)[0]
    if (SUPPORTED_LOCALES.includes(code)) return code
  }
  return 'en'
}

/** Turn a configured API URL/origin into a base ending in /api. */
export function normalizeApiBase(value) {
  if (typeof value !== 'string') return null
  let raw = value.trim()
  if (!raw) return null
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`
  try {
    const url = new URL(raw)
    let path = url.pathname.replace(/\/+$/, '')
    if (!path.endsWith('/api')) path = path ? `${path}/api` : '/api'
    return `${url.origin}${path}`
  } catch {
    return null
  }
}

/**
 * Candidate API bases for server-side public fetches. Explicit server env wins, then the origin
 * baked into the build, then local dev/low-cost fallbacks. The first one that answers wins.
 */
export function resolvePublicApiBases({
  env = process.env,
  distRoot = resolve(PROJECT_ROOT, 'dist'),
} = {}) {
  const bases = []
  const add = value => {
    const base = normalizeApiBase(value)
    if (base && !bases.includes(base)) bases.push(base)
  }

  for (const key of ['PUBLIC_API_URL', 'API_URL', 'API_BASE_URL', 'API_PUBLIC_URL', 'VITE_API_URL']) {
    add(env[key])
  }
  add(readBuildApiOrigin(distRoot))
  add(`http://127.0.0.1:${env.API_PORT || '3001'}/api`)
  /* docker-compose names the backend service `api`; the Vite dev server runs inside the web
     container there, so its loopback is not the host's published API port. */
  add(`http://api:${env.API_PORT || '3001'}/api`)
  if (env.NODE_ENV === 'production') add(`${SITE_URL}/api`)
  return bases
}

async function fetchPublicJson(bases, path, timeoutMs = 3000) {
  let lastError = null
  for (const base of bases || []) {
    try {
      const response = await fetch(`${base.replace(/\/+$/, '')}${path}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      })
      const data = await response.json().catch(() => null)
      return {
        ok: response.ok,
        status: response.status,
        data,
      }
    } catch (error) {
      lastError = error
    }
  }
  return {
    ok: false,
    status: 0,
    data: null,
    error: lastError,
  }
}

/**
 * Public origin the browser uses for API-served avatars. Mirrors the frontend's VITE_API_URL
 * resolution so Open Graph images match the avatar rendered by the page.
 */
export function resolvePublicAvatarBase({
  env = process.env,
  distRoot = resolve(PROJECT_ROOT, 'dist'),
  apiBases = [],
} = {}) {
  const candidates = [
    env.VITE_API_URL,
    readBuildApiOrigin(distRoot),
    env.PUBLIC_API_URL,
    env.API_PUBLIC_URL,
    env.API_BASE_URL,
  ]
  if (env.NODE_ENV === 'production') candidates.push(env.API_URL)

  for (const candidate of candidates) {
    const base = normalizeApiBase(candidate)
    if (!base) continue
    if (env.NODE_ENV === 'production') {
      try {
        const host = new URL(base).hostname
        if (!host.includes('.') || host === 'localhost' || host === '127.0.0.1' || host === '[::1]') continue
      } catch {
        continue
      }
    }
    return base
  }

  if (env.NODE_ENV === 'production') return `${SITE_URL}/api`
  return apiBases.find(base => base.startsWith('http://localhost'))
    || apiBases.find(base => base.startsWith('http://127.0.0.1'))
    || 'http://localhost:3001/api'
}

/** Absolute avatar URL for server-rendered metadata; null when the profile has no avatar fields. */
export function avatarUrlForUser(user, apiBase) {
  if (!user) return null
  const options = user.avatarOptions || {}
  const hasAvatar = Boolean(user.avatarStyle || user.avatarSeed || Object.keys(options).length > 0)
  if (!hasAvatar) return null
  return buildAvatarUrl({
    style: user.avatarStyle,
    seed: user.avatarSeed,
    options,
    apiBase: apiBase || resolvePublicAvatarBase(),
  })
}

const jsonLdScript = data => (
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`
)

function renderHead({
  catalog,
  title,
  description,
  canonical,
  ogType = 'website',
  image,
  imageAlt,
  imageWidth,
  imageHeight,
  profileUsername,
  jsonLd,
  robots = 'index, follow, max-image-preview:large',
}) {
  const ogLocale = catalog?.landing?.meta?.ogLocale || 'en_US'
  const imageDims = imageWidth && imageHeight
    ? `\n  <meta property="og:image:width" content="${imageWidth}">\n  <meta property="og:image:height" content="${imageHeight}">`
    : ''
  const profile = profileUsername
    ? `\n  <meta property="profile:username" content="${escapeHtml(profileUsername)}">`
    : ''

  return `<!-- public-meta -->
  <meta name="robots" content="${escapeHtml(robots)}">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta property="og:type" content="${escapeHtml(ogType)}">
  <meta property="og:site_name" content="Listify">
  <meta property="og:locale" content="${escapeHtml(ogLocale)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:image" content="${escapeHtml(image)}">${imageDims}
  <meta property="og:image:alt" content="${escapeHtml(imageAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(image)}">
  <meta name="twitter:image:alt" content="${escapeHtml(imageAlt)}">${profile}
  ${jsonLdScript(jsonLd)}
  <!-- /public-meta -->`
}

/** Inject the public head block into the cabinet shell and mark the document language. */
export function injectPublicHead(shell, head, locale) {
  let html = String(shell)
  if (locale) {
    html = html.replace(/<html\b([^>]*?)\blang="[^"]*"/i, `<html$1lang="${escapeHtml(locale)}"`)
  }
  if (PUBLIC_HEAD_MARKER.test(html)) return html.replace(PUBLIC_HEAD_MARKER, head)

  /* Older builds without the marker: still remove the cabinet's noindex and replace its title. */
  html = html.replace(/<meta\s+name="robots"\s+content="noindex"\s*\/?>\s*/i, '')
  if (/<title>[\s\S]*?<\/title>/i.test(html)) {
    return html.replace(/<title>[\s\S]*?<\/title>/i, head)
  }
  return html.replace(/<\/head>/i, `${head}\n</head>`)
}

function profileHead(profile, identifier, locale, catalog, avatarBase) {
  const user = profile.user || {}
  const defaultName = translate(catalog, 'publicProfile.defaultUsername')
  const displayName = (user.username || '').trim() || defaultName
  const handle = (user.handle || '').trim().toLowerCase()
  const identifierForUrl = handle || identifier.toLowerCase()
  const canonical = absoluteUrl(`/u/${encodeURIComponent(identifierForUrl)}`)

  const records = profile.records && typeof profile.records === 'object' ? profile.records : {}
  let totalRecords = 0
  let categoriesCount = 0
  for (const category of CATEGORIES) {
    const count = Array.isArray(records[category]) ? records[category].length : 0
    totalRecords += count
    if (count > 0) categoriesCount += 1
  }
  const listsCount = Array.isArray(profile.customLists) ? profile.customLists.length : 0

  const stats = [
    translate(catalog, 'publicProfile.records', { count: formatNumber(locale, totalRecords) }),
    translate(catalog, 'publicProfile.categoriesCount', { count: formatNumber(locale, categoriesCount) }),
  ]
  if (listsCount > 0) {
    stats.push(translate(catalog, 'publicProfile.listsCount', { count: formatNumber(locale, listsCount) }))
  }

  const title = handle ? `${displayName} (@${handle}) - Listify` : `${displayName} - Listify`
  const description = translate(catalog, 'publicProfile.metaDescription', {
    name: displayName,
    stats: stats.join(' · '),
  })
  const avatar = avatarUrlForUser(user, avatarBase)
  const image = avatar || absoluteUrl('/share.jpg')
  const imageAlt = avatar
    ? `${displayName}${handle ? ` (@${handle})` : ''}`
    : translate(catalog, 'landing.meta.imageAlt')

  const createdAt = user.createdAt ? new Date(user.createdAt) : null
  const validCreatedAt = createdAt && !Number.isNaN(createdAt.getTime())
    ? createdAt.toISOString()
    : null
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    '@id': `${canonical}#profile`,
    url: canonical,
    name: title,
    description,
    inLanguage: locale,
    isPartOf: { '@id': `${SITE_URL}/#website` },
    mainEntity: {
      '@type': 'Person',
      '@id': `${canonical}#person`,
      name: displayName,
      ...(handle ? {
        alternateName: `@${handle}`,
        identifier: handle 
      } : {}),
      url: canonical,
      ...(avatar ? { image: avatar } : {}),
      description,
      ...(validCreatedAt ? { dateCreated: validCreatedAt } : {}),
    },
  }

  return renderHead({
    catalog,
    title,
    description,
    canonical,
    ogType: 'profile',
    image,
    imageAlt,
    imageWidth: avatar ? undefined : 1200,
    imageHeight: avatar ? undefined : 630,
    profileUsername: handle || undefined,
    jsonLd,
  })
}

function directoryHead(data, locale, catalog) {
  const users = Array.isArray(data?.users) ? data.users : []
  const total = Number.isFinite(Number(data?.total)) ? Number(data.total) : users.length
  const statsTotal = Number.isFinite(Number(data?.stats?.totalRecords))
    ? Number(data.stats.totalRecords)
    : users.reduce((sum, user) => sum + (Number(user.totalRecords) || 0), 0)
  const canonical = absoluteUrl('/collections')
  const title = `${translate(catalog, 'directory.title')} - Listify`
  const subtitle = translate(catalog, 'directory.subtitle')
  const parts = [subtitle]
  if (total > 0) parts.push(translate(catalog, 'directory.meta', { count: formatNumber(locale, total) }))
  if (statsTotal > 0) {
    parts.push(translate(catalog, 'directory.publicRecords', { count: formatNumber(locale, statsTotal) }))
  }
  const description = parts.join(' ')
  const image = absoluteUrl('/share.jpg')
  const imageAlt = translate(catalog, 'landing.meta.imageAlt')

  const items = users
    .map(user => {
      const identifier = user.handle || (user.id ? String(user.id).slice(0, 8) : '')
      if (!identifier) return null
      return {
        '@type': 'ListItem',
        url: absoluteUrl(`/u/${encodeURIComponent(identifier)}`),
        name: user.username || user.handle || identifier,
      }
    })
    .filter(Boolean)
    .map((item, index) => ({
      ...item,
      position: index + 1,
    }))

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonical}#collection`,
    url: canonical,
    name: title,
    description,
    inLanguage: locale,
    isPartOf: { '@id': `${SITE_URL}/#website` },
    ...(total > 0 ? { numberOfItems: total } : {}),
    mainEntity: {
      '@type': 'ItemList',
      ...(total > 0 ? { numberOfItems: total } : {}),
      itemListElement: items,
    },
  }

  return renderHead({
    catalog,
    title,
    description,
    canonical,
    ogType: 'website',
    image,
    imageAlt,
    imageWidth: 1200,
    imageHeight: 630,
    jsonLd,
  })
}

/**
 * Resolve a clean public URL to a response description:
 *   { kind: 'redirect', status, location }
 *   { kind: 'not-found' }
 *   { kind: 'unavailable' }
 *   { kind: 'html', status, html }
 * Returns null for paths that are not public page routes.
 */
export async function resolvePublicPage({
  pathname,
  acceptLanguage = '',
  cookie = '',
  shell,
  apiBases,
  avatarBase,
  distRoot,
} = {}) {
  if (typeof pathname !== 'string') return null

  if (pathname === '/collections/') {
    return {
      kind: 'redirect',
      status: 301,
      location: '/collections',
    }
  }
  if (pathname !== '/collections' && !pathname.startsWith('/u/')) return null

  const trailing = /^\/u\/([^/]+)\/$/.exec(pathname)
  if (trailing) {
    return {
      kind: 'redirect',
      status: 301,
      location: `/u/${trailing[1]}`,
    }
  }

  const locale = resolveLocale({
    acceptLanguage,
    cookie 
  })
  const catalog = await loadCatalog(locale)
  const bases = apiBases || resolvePublicApiBases({ distRoot })

  if (pathname === '/collections') {
    const result = await fetchPublicJson(bases, '/public/users?limit=50')
    const data = result.ok ? result.data : null
    const head = directoryHead(data, locale, catalog)
    return {
      kind: 'html',
      status: 200,
      html: injectPublicHead(shell, head, locale),
    }
  }

  const match = /^\/u\/([^/]+)$/.exec(pathname)
  if (!match) return { kind: 'not-found' }
  const identifier = match[1]
  if (!/^[A-Za-z0-9_-]+$/.test(identifier)) return { kind: 'not-found' }

  const result = await fetchPublicJson(bases, `/public/user/${encodeURIComponent(identifier)}`)
  if (result.status === 404 || result.status === 403 || result.data?.error === 'PROFILE_PRIVATE') {
    return { kind: 'not-found' }
  }
  if (!result.ok || !result.data?.user) return { kind: 'unavailable' }

  const publicAvatarBase = avatarBase || resolvePublicAvatarBase({
    distRoot,
    apiBases: bases,
  })
  const head = profileHead(result.data, identifier, locale, catalog, publicAvatarBase)
  return {
    kind: 'html',
    status: 200,
    html: injectPublicHead(shell, head, locale),
  }
}

/** All public profile URLs plus the static catalogue, for the runtime sitemap.xml. */
export async function fetchProfilesForSitemap(apiBases, limit = 500, timeoutMs = 3000) {
  const bases = apiBases || resolvePublicApiBases()
  const users = []
  const seen = new Set()
  let offset = 0
  let total = Infinity

  while (offset < total && users.length < limit) {
    const pageSize = Math.min(50, limit - users.length)
    const result = await fetchPublicJson(bases, `/public/users?limit=${pageSize}&offset=${offset}`, timeoutMs)
    if (!result.ok || !Array.isArray(result.data?.users)) break
    const page = result.data.users
    for (const user of page) {
      const key = user.id || user.handle
      if (key && !seen.has(key)) {
        seen.add(key)
        users.push(user)
      }
    }
    total = Number.isFinite(Number(result.data.total)) ? Number(result.data.total) : users.length
    if (page.length === 0) break
    offset += page.length
  }

  return users
}

/** Extend the build-time sitemap with /collections and public profile URLs. */
export async function buildPublicSitemapXml({
  staticXml = '',
  apiBases,
  limit = 500,
} = {}) {
  const profiles = await fetchProfilesForSitemap(apiBases, limit)
  const extra = []
  const has = loc => staticXml.includes(`<loc>${escapeXml(loc)}</loc>`)

  const collectionsUrl = absoluteUrl('/collections')
  if (!has(collectionsUrl)) {
    extra.push(`  <url>\n    <loc>${escapeXml(collectionsUrl)}</loc>\n  </url>`)
  }

  for (const user of profiles) {
    const identifier = user.handle || (user.id ? String(user.id).slice(0, 8) : '')
    if (!identifier) continue
    const loc = absoluteUrl(`/u/${encodeURIComponent(identifier)}`)
    if (has(loc)) continue
    extra.push(`  <url>\n    <loc>${escapeXml(loc)}</loc>\n  </url>`)
  }

  if (extra.length === 0) return staticXml
  if (staticXml.includes('</urlset>')) {
    return staticXml.replace('</urlset>', `${extra.join('\n')}\n</urlset>`)
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${extra.join('\n')}
</urlset>
`
}
