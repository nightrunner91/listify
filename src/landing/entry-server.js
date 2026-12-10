import { renderToString } from 'vue/server-renderer'
import { createLandingApp } from './app.js'

/* Used only by scripts/prerender.mjs: the landing's markup is static, so the build renders it once
   and writes it into dist/index.html. */
export const render = () => renderToString(createLandingApp())
