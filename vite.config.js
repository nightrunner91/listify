import {
  fileURLToPath,
  URL
} from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { SITE_URL } from './site.config.mjs'

/* Fills __SITE_URL__ in the HTML inputs at serve and build time, so index.html can carry absolute
   canonical/Open Graph URLs without hard-coding the host in the template. */
const siteUrl = () => ({
  name: 'site-url',
  transformIndexHtml: html => html.replaceAll('__SITE_URL__', SITE_URL),
})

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
  }), siteUrl()],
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
