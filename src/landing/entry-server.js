import { renderToString } from 'vue/server-renderer'
import { createLandingApp } from './app.js'

/* Used only by scripts/prerender.mjs: the landing's markup is static, so the build renders it once
   per locale and writes each page into its own directory. */
export const render = (locale = 'en') => renderToString(createLandingApp(locale))
