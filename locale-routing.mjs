import { LANDING_LOCALES } from './src/landing/locales.mjs'

/* Shared locale resolution for the production server, the Vite middleware and the prerenderer.
   The landing root redirect uses the same stored cookie and Accept-Language rules as the public
   page metadata, so the first request already knows which language to send. */

export const CRAWLER_USER_AGENT_SOURCE = 'bot|crawl|spider|slurp|bingpreview|facebookexternalhit'
const CRAWLER_PATTERN = new RegExp(CRAWLER_USER_AGENT_SOURCE, 'i')
const SUPPORTED_LOCALES = LANDING_LOCALES.map(locale => locale.code)
const LANDING_PATHS = new Map(LANDING_LOCALES.map(locale => [locale.code, locale.path]))

export const isCrawler = userAgent => CRAWLER_PATTERN.test(String(userAgent || ''))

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

/* A first visit to the English root lands on the visitor's language before any HTML is sent,
   unless the choice is already stored or the visitor is a crawler (which must keep reading the
   English x-default page). Returning null means the request stays on `/`. */
export function resolveRootLocaleRedirect({
  pathname,
  search = '',
  acceptLanguage = '',
  cookie = '',
  userAgent = '',
} = {}) {
  if (pathname !== '/' || isCrawler(userAgent)) return null
  const locale = resolveLocale({
    acceptLanguage,
    cookie
  })
  if (locale === 'en') return null
  const path = LANDING_PATHS.get(locale)
  return path ? `${path}${search}` : null
}
