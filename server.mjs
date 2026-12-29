import {
  readFile, stat 
} from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import {
  createServer, request as httpRequest
} from 'node:http'
import { request as httpsRequest } from 'node:https'
import {
  extname, resolve, sep 
} from 'node:path'
import { gzip } from 'node:zlib'
import { promisify } from 'node:util'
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

/* The production server for the built site.

   Railway's static serving answers every unknown path with index.html (a soft 404 for Google) and
   sends no Cache-Control. This serves dist instead: real 404s, one canonical host path per page,
   immutable caching for hashed assets, revalidation for HTML. The landing and the cabinet are
   separate builds with hash routing, so the only rewrite needed is a directory index — there is no
   SPA catch-all to keep. */

const ROOT = resolve(process.env.DIST_DIR || 'dist')
const PORT = Number(process.env.PORT || 3000)

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp4': 'video/mp4',
  '.webmanifest': 'application/manifest+json',
}

const HASHED = /[.-][0-9a-f]{8,}\.[a-z0-9]+$/i

const cacheFor = path => {
  if (path.endsWith('.html')) return 'no-cache'
  if (HASHED.test(path)) return 'public, max-age=31536000, immutable'
  if (path.startsWith('/assets/fonts/') || path.startsWith('/assets/icons/') || path.startsWith('/assets/avatars/')) {
    return 'public, max-age=31536000, immutable'
  }
  /* Public files keep stable names (favicons, manifest, brand SVGs, bootstrap CSS), so they must
     revalidate through ETag instead of staying stale for a week after a deploy. */
  return 'no-cache'
}

const BUILD_API_ORIGIN = readBuildApiOrigin(ROOT)
const API_ORIGINS = resolveApiOrigins(process.env.VITE_API_URL, BUILD_API_ORIGIN)
/* Browser requests stay on this origin under /api; the cabinet's httpOnly refresh cookie is then
   first-party even when the API lives on a separate Railway service. API_URL can override the
   build-time origin at runtime (for example an internal service hostname). */
const API_UPSTREAM = resolveApiOrigins(
  process.env.API_URL,
  process.env.VITE_API_URL,
  BUILD_API_ORIGIN,
)[0] || null
const PUBLIC_API_BASES = resolvePublicApiBases({
  env: process.env,
  distRoot: ROOT,
})
const PUBLIC_AVATAR_BASE = resolvePublicAvatarBase({
  env: process.env,
  distRoot: ROOT,
  apiBases: PUBLIC_API_BASES,
})
const CABINET_SHELL = resolve(ROOT, 'cabinet/index.html')
let cabinetShellCache = null

const readCabinetShell = async () => {
  const info = await stat(CABINET_SHELL)
  const key = `${info.size}:${Math.floor(info.mtimeMs)}`
  if (cabinetShellCache?.key === key) return cabinetShellCache.text
  const text = await readFile(CABINET_SHELL, 'utf8')
  cabinetShellCache = {
    key,
    text,
  }
  return text
}

const sendHtml = (req, res, html, {
  status = 200, cacheControl = 'no-cache', extraHeaders = {}
} = {}) => {
  const body = Buffer.from(html)
  const csp = securityHeaders({
    scriptHashes: inlineScriptHashes(html),
    apiOrigins: API_ORIGINS,
  })['Content-Security-Policy']
  res.writeHead(status, {
    ...baseHeaders,
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': cacheControl,
    'Content-Length': body.length,
    'Content-Security-Policy': csp,
    ...extraHeaders,
  })
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  res.end(body)
}

const baseHeaders = {
  ...securityHeaders({ apiOrigins: API_ORIGINS }),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
}

/* Inline scripts differ per prerendered page (JSON-LD per locale, the locale redirect), so the CSP
   for an HTML document carries the hashes of the scripts that document actually contains. */
const htmlCspCache = new Map()

const cspForHtml = async (found, etag) => {
  const key = `${found.file}:${etag}`
  let hashes = htmlCspCache.get(key)
  if (!hashes) {
    hashes = inlineScriptHashes(await readFile(found.file, 'utf8'))
    if (htmlCspCache.size > 200) htmlCspCache.clear()
    htmlCspCache.set(key, hashes)
  }
  return securityHeaders({
    scriptHashes: hashes,
    apiOrigins: API_ORIGINS,
  })['Content-Security-Policy']
}

const fileAt = async path => {
  const file = resolve(ROOT, `.${path}`)
  if (file !== ROOT && !file.startsWith(ROOT + sep)) return null
  try {
    const info = await stat(file)
    return info.isFile() ? {
      file,
      info 
    } : null
  } catch {
    return null
  }
}

const send = (res, status, headers, body = '') => {
  res.writeHead(status, {
    ...baseHeaders,
    ...headers 
  })
  res.end(body)
}

const PROXY_STRIPPED_HEADERS = [
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]

const proxyApiRequest = (req, res, upstream, pathAndSearch) => {
  const target = new URL(pathAndSearch, upstream)
  const headers = {
    ...req.headers,
    host: target.host,
    'x-forwarded-host': req.headers['x-forwarded-host'] || req.headers.host || '',
  }
  for (const name of PROXY_STRIPPED_HEADERS) delete headers[name]

  const transport = target.protocol === 'https:' ? httpsRequest : httpRequest
  const upstreamReq = transport(target, {
    method: req.method,
    headers,
  }, (upstreamRes) => {
    const responseHeaders = {...upstreamRes.headers,}
    for (const name of PROXY_STRIPPED_HEADERS) delete responseHeaders[name]
    res.writeHead(upstreamRes.statusCode || 502, responseHeaders)
    upstreamRes.pipe(res)
  })

  upstreamReq.on('error', (error) => {
    console.error('listify: API proxy request failed:', error.message)
    if (res.headersSent) {
      res.destroy()
      return
    }
    const body = JSON.stringify({
      error: 'API_UNAVAILABLE',
      message: 'API is temporarily unavailable',
    })
    res.writeHead(502, {
      ...baseHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Length': Buffer.byteLength(body),
    })
    res.end(body)
  })
  req.on('aborted', () => upstreamReq.destroy())
  req.pipe(upstreamReq)
}

const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.mjs', '.json', '.xml', '.txt', '.svg'])
const gzipAsync = promisify(gzip)
const gzCache = new Map()

const serveFile = async (req, res, path, found) => {
  const ext = extname(found.file).toLowerCase()
  const etag = `W/"${found.info.size.toString(16)}-${Math.floor(found.info.mtimeMs).toString(16)}"`
  const pageCsp = ext === '.html' ? await cspForHtml(found, etag) : null
  const headers = {
    'Content-Type': TYPES[ext] || 'application/octet-stream',
    'Cache-Control': cacheFor(path),
    ETag: etag,
    'Last-Modified': found.info.mtime.toUTCString(),
  }
  if (pageCsp) headers['Content-Security-Policy'] = pageCsp
  if (path.startsWith('/cabinet/')) headers['X-Robots-Tag'] = 'noindex'

  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, {
      ...baseHeaders,
      ...(pageCsp ? { 'Content-Security-Policy': pageCsp } : {}),
      'Cache-Control': headers['Cache-Control'],
      ETag: etag 
    })
    res.end()
    return
  }

  /* The edge compresses too, but compressing here keeps the origin honest (and self-hosting
     useful) and makes local measurements match production. */
  const wantsGzip = COMPRESSIBLE.has(ext) && found.info.size > 1024 &&
    /\bgzip\b/.test(req.headers['accept-encoding'] || '')
  if (wantsGzip) headers.Vary = 'Accept-Encoding'

  if (wantsGzip) {
    const key = `${found.file}:${etag}`
    let body = gzCache.get(key)
    if (!body) {
      if (gzCache.size > 200) gzCache.clear()
      body = await gzipAsync(await readFile(found.file))
      gzCache.set(key, body)
    }
    res.writeHead(200, {
      ...baseHeaders,
      ...headers,
      'Content-Encoding': 'gzip',
      'Content-Length': body.length,
    })
    if (req.method === 'HEAD') {
      res.end()
      return
    }
    res.end(body)
    return
  }

  res.writeHead(200, {
    ...baseHeaders,
    ...headers,
    'Content-Length': found.info.size 
  })
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  createReadStream(found.file).pipe(res)
}

const notFound = async (req, res) => {
  const page = await fileAt('/404.html')
  if (!page) {
    send(res, 404, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    }, 'Not found\n')
    return
  }
  res.writeHead(404, {
    ...baseHeaders,
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': page.info.size,
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex',
  })
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  createReadStream(page.file).pipe(res)
}

const server = createServer(async (req, res) => {
  let path
  let search = ''
  let pathAndSearch = ''
  try {
    const url = new URL(req.url, 'http://localhost')
    pathAndSearch = `${url.pathname}${url.search}`
    path = decodeURIComponent(url.pathname)
    search = url.search
  } catch {
    send(res, 400, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Bad request\n')
    return
  }

  /* Keep browser API calls same-origin so the refresh cookie is first-party. */
  if (path === '/api' || path.startsWith('/api/')) {
    if (!API_UPSTREAM) {
      const body = JSON.stringify({
        error: 'API_UNAVAILABLE',
        message: 'API upstream is not configured',
      })
      send(res, 502, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Length': Buffer.byteLength(body),
      }, body)
      return
    }
    proxyApiRequest(req, res, API_UPSTREAM, pathAndSearch)
    return
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    send(res, 405, {
      Allow: 'GET, HEAD',
      'Content-Type': 'text/plain; charset=utf-8' 
    }, 'Method not allowed\n')
    return
  }

  /* Pick the visitor's landing language on the server so the English root never paints before the
     language page is requested. Crawlers and stored English choices stay on `/`. */
  const localeRedirect = resolveRootLocaleRedirect({
    pathname: path,
    search,
    acceptLanguage: req.headers['accept-language'] || '',
    cookie: req.headers.cookie || '',
    userAgent: req.headers['user-agent'] || '',
  })
  if (localeRedirect) {
    send(res, 302, {
      Location: localeRedirect,
      'Cache-Control': 'no-store',
      Vary: 'Accept-Language, Cookie',
    })
    return
  }

  /* One URL per page: the shell and directory indexes redirect to their canonical form. */
  if (path === '/index.html') {
    send(res, 301, { Location: '/' })
    return
  }
  if (path === '/cabinet' || path === '/cabinet/index.html') {
    send(res, 301, { Location: '/cabinet/' })
    return
  }
  if (path.endsWith('/index.html')) {
    send(res, 301, { Location: path.slice(0, -'index.html'.length) })
    return
  }

  /* Legacy public links move to the clean routes. */
  if (path === '/community' || path === '/community/') {
    send(res, 301, { Location: `/collections${search}` })
    return
  }
  const legacyProfile = /^\/(?:profile|user)\/([^/]+)\/?$/.exec(path)
  if (legacyProfile) {
    send(res, 301, { Location: `/u/${legacyProfile[1]}${search}` })
    return
  }

  /* Public profiles and the directory are real URLs with server-rendered metadata. */
  if (path === '/collections' || path === '/collections/' || path.startsWith('/u/')) {
    try {
      const shell = await readCabinetShell()
      const result = await resolvePublicPage({
        pathname: path,
        acceptLanguage: req.headers['accept-language'] || '',
        cookie: req.headers.cookie || '',
        shell,
        apiBases: PUBLIC_API_BASES,
        avatarBase: PUBLIC_AVATAR_BASE,
        distRoot: ROOT,
      })
      if (result?.kind === 'redirect') {
        send(res, result.status || 301, { Location: `${result.location}${search}` })
        return
      }
      if (result?.kind === 'html') {
        sendHtml(req, res, result.html, { status: result.status || 200 })
        return
      }
      if (result?.kind === 'not-found') {
        await notFound(req, res)
        return
      }
      if (result?.kind === 'unavailable') {
        send(res, 503, {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex',
        }, 'Service unavailable\n')
        return
      }
    } catch (error) {
      console.error('listify: public page render failed:', error)
      await notFound(req, res)
      return
    }
  }

  /* The static sitemap lists the landing and /collections; add live public profiles at runtime. */
  if (path === '/sitemap.xml') {
    const staticFile = await fileAt('/sitemap.xml')
    const staticXml = staticFile ? await readFile(staticFile.file, 'utf8') : ''
    let xml = staticXml
    try {
      xml = await buildPublicSitemapXml({
        staticXml,
        apiBases: PUBLIC_API_BASES,
      })
    } catch (error) {
      console.error('listify: sitemap update failed:', error)
    }
    const body = Buffer.from(xml)
    res.writeHead(200, {
      ...baseHeaders,
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
      'Content-Length': body.length,
    })
    if (req.method === 'HEAD') {
      res.end()
      return
    }
    res.end(body)
    return
  }

  /* a directory index reached without its slash (a locale root such as /ru) gets the canonical form */
  if (!path.endsWith('/') && await fileAt(`${path}/index.html`)) {
    send(res, 301, { Location: `${path}/` })
    return
  }

  const file = path.endsWith('/') ? `${path}index.html` : path
  const found = await fileAt(file)
  if (found) {
    await serveFile(req, res, file, found)
    return
  }

  await notFound(req, res)
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`listify: serving ${ROOT} on :${PORT}`)
})
