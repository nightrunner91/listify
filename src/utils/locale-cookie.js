export const LOCALE_COOKIE_NAME = 'ly_i18n_locale'
const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

/* The server reads this cookie on the root landing request to redirect before any HTML is sent.
   localStorage alone is not visible to the server, so every stored choice is mirrored here. */
export const writeLocaleCookie = locale => {
  if (typeof document === 'undefined' || !locale) return
  const secure = typeof location !== 'undefined' && location.protocol === 'https:'
    ? '; Secure'
    : ''
  try {
    document.cookie = `${LOCALE_COOKIE_NAME}=${encodeURIComponent(locale)}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax${secure}`
  } catch {
    /* cookies blocked: the stored locale still works inside the app */
  }
}
