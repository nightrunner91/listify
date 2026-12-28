import { createI18n } from 'vue-i18n'
import en from './locales/en.json'
import { writeLocaleCookie } from '@/utils/locale-cookie.js'

export const LOCALE_KEY = 'ly_i18n_locale'
export const SUPPORTED_LOCALES = ['en', 'ru', 'ro', 'uk', 'pl', 'fr', 'es', 'de']

export const isSupportedLocale = value => SUPPORTED_LOCALES.includes(value)

/* English is the fallback for every locale, so it ships in the main chunk; the other catalogs are
   split into their own chunks and fetched on demand when the interface language changes. */
const localeLoaders = {
  ru: () => import('./locales/ru.json'),
  ro: () => import('./locales/ro.json'),
  uk: () => import('./locales/uk.json'),
  pl: () => import('./locales/pl.json'),
  fr: () => import('./locales/fr.json'),
  es: () => import('./locales/es.json'),
  de: () => import('./locales/de.json')
}

// Try to get saved language from localStorage
const getSavedLocale = () => {
  try {
    const saved = localStorage.getItem(LOCALE_KEY)
    if (saved) return saved
  } catch (e) {
    console.error('Error reading locale from localStorage', e)
  }
  return null
}

// Get browser language (e.g. "en-US" -> "en")
const getBrowserLocale = () => {
  const navigatorLocale = navigator.languages !== undefined ? navigator.languages[0] : navigator.language
  if (!navigatorLocale) return 'en'
  const trimmedLocale = navigatorLocale.trim().split(/-|_/)[0].toLowerCase()
  return trimmedLocale
}

const getStartingLocale = () => {
  const saved = getSavedLocale()
  if (saved && isSupportedLocale(saved)) {
    return saved
  }
  const browser = getBrowserLocale()
  if (isSupportedLocale(browser)) {
    return browser
  }
  return 'en'
}

const i18n = createI18n({
  legacy: false, // use Composition API
  locale: 'en',
  fallbackLocale: 'en',
  messages: { en }
})

const loadedLocales = new Set(['en'])
const localePromises = new Map()

const loadLocale = (locale) => {
  if (locale === 'en' || loadedLocales.has(locale)) return Promise.resolve()

  let promise = localePromises.get(locale)
  if (!promise) {
    promise = localeLoaders[locale]()
      .then((module) => {
        i18n.global.setLocaleMessage(locale, module.default ?? module)
        loadedLocales.add(locale)
      })
      .catch((error) => {
        localePromises.delete(locale)
        throw error
      })
    localePromises.set(locale, promise)
  }
  return promise
}

const applyLocale = (locale) => {
  i18n.global.locale.value = locale
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale
  }
}

/** Loads the starting catalog before the app mounts, so the first render never flashes English. */
export const initI18n = async () => {
  const saved = getSavedLocale()
  const locale = getStartingLocale()
  if (saved && isSupportedLocale(saved)) writeLocaleCookie(saved)
  try {
    await loadLocale(locale)
  } catch (e) {
    console.error('Error loading locale', locale, e)
    applyLocale('en')
    return 'en'
  }
  applyLocale(locale)
  return locale
}

// Add a hook to save locale changes
export const setI18nLanguage = async (locale) => {
  if (!isSupportedLocale(locale)) return false

  try {
    await loadLocale(locale)
  } catch (e) {
    console.error('Error loading locale', locale, e)
    return false
  }

  applyLocale(locale)

  try {
    localStorage.setItem(LOCALE_KEY, locale)
  } catch (e) {
    console.error('Error saving locale to localStorage', e)
  }
  writeLocaleCookie(locale)
  return true
}

export { getSavedLocale }

export default i18n
