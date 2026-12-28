import { renderToString } from 'vue/server-renderer'
import { createLandingApp } from './app.js'
import { loadLandingMessages } from './i18n.js'

/* Used only by scripts/prerender.mjs: the landing's markup is static, so the build renders it once
   per locale and writes each page into its own directory. */
export const render = async (locale = 'en') => {
  const messages = await loadLandingMessages(locale)
  return renderToString(createLandingApp(locale, messages))
}
