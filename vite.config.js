import {
  fileURLToPath,
  URL
} from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue()],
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
