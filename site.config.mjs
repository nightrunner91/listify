/* The one place the public origin lives.

   Used by vite.config.js to fill %SITE_URL% in index.html, and by scripts/prerender.mjs for the
   canonical, the Open Graph URLs, the JSON-LD @ids and the generated robots.txt / sitemap.xml.
   On a custom domain, change this and rerun the build; nothing else hard-codes the host.
   The only remaining literal is the one in public/404.html (a static page with no build step). */
export const SITE_URL = 'https://listify-me.up.railway.app'

/** Absolute URL for a path on the site. `abs('/share.jpg')` -> 'https://…/share.jpg'. */
export const absoluteUrl = path => `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`
