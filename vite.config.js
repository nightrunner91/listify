import { readFile } from 'node:fs/promises'
import {
  resolve,
  sep
} from 'node:path'
import {
  fileURLToPath,
  URL
} from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import {
  inlineScriptHashes,
  readBuildApiOrigin,
  resolveApiOrigins,
  securityHeaders,
} from './csp.mjs'
import { SITE_URL } from './site.config.mjs'

/* Fills __SITE_URL__ in the HTML inputs at serve and build time, so index.html can carry absolute
   canonical/Open Graph URLs without hard-coding the host in the template. */
const siteUrl = () => ({
  name: 'site-url',
  transformIndexHtml: html => html.replaceAll('__SITE_URL__', SITE_URL),
})

/* Serves the same CSP/Permissions-Policy headers as server.mjs in dev and preview. The dev server
   uses the default API origin the cabinet falls back to (localhost:3001) and allows the HMR
   WebSocket; preview reads the built HTML to hash the prerendered inline scripts. */
const securityHeadersPlugin = () => {
  const distRoot = resolve('dist')
  const previewApiOrigins = resolveApiOrigins(
    readBuildApiOrigin(distRoot),
    process.env.VITE_API_URL,
  )
  const devApiOrigins = resolveApiOrigins(
    process.env.VITE_API_URL,
    'http://localhost:3001',
  )

  const apply = (res, headers) => {
    for (const [name, value] of Object.entries(headers)) res.setHeader(name, value)
  }

  return {
    name: 'security-headers',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        apply(res, securityHeaders({
          apiOrigins: devApiOrigins,
          dev: true,
        }))
        next()
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        let scriptHashes = []
        try {
          const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
          if (pathname.endsWith('/') || pathname.endsWith('.html')) {
            const relative = pathname.endsWith('/') ? `${pathname}index.html` : pathname
            const file = resolve(distRoot, `.${relative}`)
            if (file.startsWith(distRoot + sep)) {
              try {
                scriptHashes = inlineScriptHashes(await readFile(file, 'utf8'))
              } catch {
                /* not a built HTML page: keep the base policy */
              }
            }
          }
        } catch {
          /* malformed URL: the static middleware will answer */
        }
        apply(res, securityHeaders({
          scriptHashes,
          apiOrigins: previewApiOrigins,
        }))
        next()
      })
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig({
  // The landing's templates point at public assets by their served path (/assets/icons/...).
  // The asset-URL transform would rewrite those into module imports, which cannot resolve a
  // public path. Nothing in the app uses a static asset URL in a template, so it stays off.
  plugins: [vue({
    template: {
      transformAssetUrls: false,
      compilerOptions: { isCustomElement: tag => tag === 'altcha-widget' },
    },
  }), siteUrl(), securityHeadersPlugin()],
  base: '/',
  build: {
    rollupOptions: {
      input: {
        landing: fileURLToPath(new URL('./index.html', import.meta.url)),
        cabinet: fileURLToPath(new URL('./cabinet/index.html', import.meta.url)),
      },
    },
  },
  server: {port: 5173,},
  css: {
    preprocessorOptions: {
      scss: {
        additionalData: '@use "@/assets/styles/@core/globals.scss";',
        // Styles still rely on legacy Sass syntax (@import, global functions).
        // Silence the noise for now; migrate the SCSS when upgrading Vite/Sass.
        silenceDeprecations: [
          'legacy-js-api',
          'import',
          'global-builtin',
          'color-functions',
          'if-function',
          'slash-div',
        ],
      },
    },
  },
  resolve: {alias: {'@': fileURLToPath(new URL('./src', import.meta.url))}}
})
