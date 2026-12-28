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
import { visualizer } from 'rollup-plugin-visualizer'
import {
  inlineScriptHashes,
  readBuildApiOrigin,
  resolveApiOrigins,
  securityHeaders,
} from './csp.mjs'
import {
  buildPublicSitemapXml,
  resolvePublicApiBases,
  resolvePublicAvatarBase,
  resolvePublicPage,
} from './public-pages.mjs'
import { resolveRootLocaleRedirect } from './locale-routing.mjs'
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

/* Serves /u/:handle and /collections with the same server-rendered metadata as server.mjs, so
   dev and preview show the real social cards and clean URLs instead of a blank/fallback page. */
const publicPagesPlugin = () => {
  const distRoot = resolve('dist')
  const previewApiBases = resolvePublicApiBases({ distRoot })
  const devEnv = {
    ...process.env,
    VITE_API_URL: process.env.VITE_API_URL || 'http://localhost:3001',
  }
  const devApiBases = resolvePublicApiBases({
    env: devEnv,
    distRoot,
  })
  const devAvatarBase = resolvePublicAvatarBase({
    env: devEnv,
    distRoot,
    apiBases: devApiBases,
  })
  const previewAvatarBase = resolvePublicAvatarBase({
    env: process.env,
    distRoot,
    apiBases: previewApiBases,
  })

  const apply = (res, headers) => {
    for (const [name, value] of Object.entries(headers)) res.setHeader(name, value)
  }

  const handle = ({
    dev, transformHtml, apiBases, avatarBase
  }) => async (req, res, next) => {
    const apiOrigins = resolveApiOrigins(...apiBases)
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next()
      return
    }

    let url
    try {
      url = new URL(req.url, 'http://localhost')
    } catch {
      next()
      return
    }
    let pathname
    try {
      pathname = decodeURIComponent(url.pathname)
    } catch {
      next()
      return
    }
    const search = url.search

    const localeRedirect = resolveRootLocaleRedirect({
      pathname,
      search,
      acceptLanguage: req.headers['accept-language'] || '',
      cookie: req.headers.cookie || '',
      userAgent: req.headers['user-agent'] || '',
    })
    if (localeRedirect) {
      res.statusCode = 302
      res.setHeader('Location', localeRedirect)
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Vary', 'Accept-Language, Cookie')
      res.end()
      return
    }

    if (pathname === '/community' || pathname === '/community/') {
      res.statusCode = 301
      res.setHeader('Location', `/collections${search}`)
      res.end()
      return
    }
    const legacyProfile = /^\/(?:profile|user)\/([^/]+)\/?$/.exec(pathname)
    if (legacyProfile) {
      res.statusCode = 301
      res.setHeader('Location', `/u/${legacyProfile[1]}${search}`)
      res.end()
      return
    }

    if (pathname === '/sitemap.xml') {
      try {
        const staticXml = dev
          ? ''
          : await readFile(resolve(distRoot, 'sitemap.xml'), 'utf8').catch(() => '')
        const xml = await buildPublicSitemapXml({
          staticXml,
          apiBases,
        })
        apply(res, {
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
        })
        res.statusCode = 200
        res.end(req.method === 'HEAD' ? undefined : xml)
      } catch {
        next()
      }
      return
    }

    if (pathname !== '/collections' && pathname !== '/collections/' && !pathname.startsWith('/u/')) {
      next()
      return
    }

    let shell
    try {
      const shellFile = dev
        ? resolve('cabinet/index.html')
        : resolve(distRoot, 'cabinet/index.html')
      shell = await readFile(shellFile, 'utf8')
    } catch {
      next()
      return
    }

    let result
    try {
      result = await resolvePublicPage({
        pathname,
        acceptLanguage: req.headers['accept-language'] || '',
        cookie: req.headers.cookie || '',
        shell,
        apiBases,
        avatarBase,
        distRoot,
      })
    } catch {
      next()
      return
    }
    if (!result) {
      next()
      return
    }

    if (result.kind === 'redirect') {
      res.statusCode = result.status || 301
      res.setHeader('Location', `${result.location}${search}`)
      res.end()
      return
    }

    if (result.kind === 'html') {
      let html = result.html
      if (dev && transformHtml) html = await transformHtml(req.url, html)
      apply(res, {
        ...securityHeaders({
          scriptHashes: inlineScriptHashes(html),
          apiOrigins,
          dev,
        }),
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'X-Frame-Options': 'SAMEORIGIN',
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache',
      })
      res.statusCode = result.status || 200
      res.end(req.method === 'HEAD' ? undefined : html)
      return
    }

    const status = result.kind === 'unavailable' ? 503 : 404
    try {
      const pageFile = dev
        ? resolve('public/404.html')
        : resolve(distRoot, '404.html')
      const html = await readFile(pageFile, 'utf8').catch(() => '')
      apply(res, {
        ...securityHeaders({
          scriptHashes: inlineScriptHashes(html),
          apiOrigins,
          dev,
        }),
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex',
      })
      res.statusCode = status
      res.end(req.method === 'HEAD' ? undefined : html)
    } catch {
      next()
    }
  }

  return {
    name: 'public-pages',
    configureServer(server) {
      server.middlewares.use(handle({
        dev: true,
        apiBases: devApiBases,
        avatarBase: devAvatarBase,
        transformHtml: (url, html) => server.transformIndexHtml(url, html),
      }))
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle({
        dev: false,
        apiBases: previewApiBases,
        avatarBase: previewAvatarBase,
      }))
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  // The landing's templates point at public assets by their served path (/assets/icons/...).
  // The asset-URL transform would rewrite those into module imports, which cannot resolve a
  // public path. Nothing in the app uses a static asset URL in a template, so it stays off.
  plugins: [vue({
    template: {
      transformAssetUrls: false,
      compilerOptions: { isCustomElement: tag => tag === 'altcha-widget' },
    },
  }), siteUrl(), securityHeadersPlugin(), publicPagesPlugin(),
  ...(mode === 'analyze'
    ? [visualizer({
      filename: 'scratch/bundle-stats.html',
      template: 'treemap',
      gzipSize: true,
      brotliSize: true,
    })]
    : [])],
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
  /* A production-style same-origin deploy publishes the API under /api, so let the local preview
     proxy to the dev API instead of failing cabinet requests (and Lighthouse runs). */
  preview: { proxy: { '/api': process.env.PREVIEW_API_PROXY || 'http://127.0.0.1:3001' } },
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
}))
