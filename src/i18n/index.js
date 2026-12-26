import { createI18n } from 'vue-i18n'
import moment from 'moment'
import 'moment/dist/locale/ru'
import 'moment/dist/locale/ro'
import 'moment/dist/locale/uk'
import 'moment/dist/locale/pl'
import 'moment/dist/locale/fr'
import 'moment/dist/locale/es'
import 'moment/dist/locale/de'
import en from './locales/en.json'
import ru from './locales/ru.json'
import ro from './locales/ro.json'
import uk from './locales/uk.json'
import pl from './locales/pl.json'
import fr from './locales/fr.json'
import es from './locales/es.json'
import de from './locales/de.json'

export const LOCALE_KEY = 'ly_i18n_locale'
export const SUPPORTED_LOCALES = ['en', 'ru', 'ro', 'uk', 'pl', 'fr', 'es', 'de']

export const isSupportedLocale = value => SUPPORTED_LOCALES.includes(value)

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

const startingLocale = getStartingLocale()

// Initialize moment locale
moment.locale(startingLocale)

const i18n = createI18n({
  legacy: false, // use Composition API
  locale: startingLocale,
  fallbackLocale: 'en',
  messages: {
    en,
    ru,
    ro,
    uk,
    pl,
    fr,
    es,
    de
  }
})

if (typeof document !== 'undefined') {
  document.documentElement.lang = startingLocale
}

// Add a hook to save locale changes
export const setI18nLanguage = (locale) => {
  if (!isSupportedLocale(locale)) return false

  if (i18n.mode === 'legacy') {
    i18n.global.locale = locale
  } else {
    i18n.global.locale.value = locale
  }

  // Update moment locale
  moment.locale(locale)
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale
  }

  try {
    localStorage.setItem(LOCALE_KEY, locale)
  } catch (e) {
    console.error('Error saving locale to localStorage', e)
  }
  return true
}

export { getSavedLocale }

export default i18n

