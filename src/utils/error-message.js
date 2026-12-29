import en from '@/i18n/locales/en.json'

const DEFAULT_FALLBACK_KEY = 'errors.UNKNOWN'

/**
 * Resolve a localized message for an API/network error by its stable error code.
 * The raw server `message` is never shown; unknown codes fall back to a generic
 * localized message.
 *
 * @param {unknown} error
 * @param {(key: string) => string} t
 * @param {string} [fallbackKey]
 * @returns {string}
 */
export function errorMessage(error, t, fallbackKey = DEFAULT_FALLBACK_KEY) {
  const code = error?.code
  if (typeof code === 'string' && Object.prototype.hasOwnProperty.call(en.errors, code)) {
    return t(`errors.${code}`)
  }
  return t(fallbackKey)
}
