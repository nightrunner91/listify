import { createI18n } from 'vue-i18n'
import en from '@/i18n/locales/en.json'
import {
  LANDING_LOCALES, landingLocaleCodes
} from './locales.mjs'

/* The landing's own i18n instance. It reads the same catalogs the cabinet does, so a category,
   status or dialog label is never translated twice, and it writes the same storage key, so the
   language picked here opens the app in the same one.

   English is the fallback shipped in the main chunk; every other catalog is a separate chunk
   loaded for the page's language before hydration, so a visitor downloads one translation. */

const localeLoaders = {
  de: () => import('@/i18n/locales/de.json'),
  es: () => import('@/i18n/locales/es.json'),
  fr: () => import('@/i18n/locales/fr.json'),
  pl: () => import('@/i18n/locales/pl.json'),
  ro: () => import('@/i18n/locales/ro.json'),
  ru: () => import('@/i18n/locales/ru.json'),
  uk: () => import('@/i18n/locales/uk.json')
}

const codes = new Set(landingLocaleCodes)

export const isLandingLocale = code => codes.has(code)

export const loadLandingMessages = async (locale = 'en') => {
  const code = codes.has(locale) ? locale : 'en'
  if (code === 'en') return { en }
  const module = await localeLoaders[code]()
  return {
    en,
    [code]: module.default ?? module
  }
}

export const createLandingI18n = (locale = 'en', messages = { en }) => createI18n({
  legacy: false,
  locale: codes.has(locale) ? locale : 'en',
  fallbackLocale: 'en',
  messages,
})

/* One instance for the browser. The build creates its own per page, so a render never shares state. */
let clientInstance = null

export const getClientLandingI18n = (locale = 'en', messages) => {
  if (!clientInstance) clientInstance = createLandingI18n(locale, messages ?? { en })
  return clientInstance
}

export const tClient = (key, params) => clientInstance?.global.t(key, params) ?? key

/* The page's language is decided by its URL, which the build wrote and the head script may have
   redirected to. The browser never renegotiates it from storage: that would change the copy after
   hydration and, on a prerendered page, put the client out of step with the markup. */
export const resolveDocumentLocale = () => {
  if (typeof document === 'undefined') return 'en'
  const fromPath = window.location.pathname.split('/').filter(Boolean)[0]
  if (isLandingLocale(fromPath)) return fromPath
  const fromHtml = document.documentElement.lang
  return isLandingLocale(fromHtml) ? fromHtml : 'en'
}

/* Development serves the one shell for every path, so the head it carries is always English. Keep
   it honest there. In the build the prerendered head already matches and every write is a no-op. */
export const syncDocumentLocale = (locale) => {
  if (typeof document === 'undefined') return
  const i18n = getClientLandingI18n(locale)
  const t = key => i18n.global.t(key)
  const head = document.head
  document.documentElement.lang = i18n.global.locale.value

  const set = (selector, value) => {
    const node = head.querySelector(selector)
    if (node && value) node.setAttribute('content', value)
  }

  document.title = t('landing.meta.title')
  set('meta[name="description"]', t('landing.meta.description'))
  set('meta[property="og:title"]', t('landing.meta.ogTitle'))
  set('meta[property="og:description"]', t('landing.meta.ogDescription'))
  set('meta[property="og:locale"]', t('landing.meta.ogLocale'))
  set('meta[name="twitter:title"]', t('landing.meta.ogTitle'))
  set('meta[name="twitter:description"]', t('landing.meta.ogDescription'))
}

export { LANDING_LOCALES }
