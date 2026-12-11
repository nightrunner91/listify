import { createSSRApp } from 'vue'
import LandingPage from './LandingPage.vue'
import { createLandingI18n } from './i18n.js'

/* One factory for the build: entry-server.js renders it to a string once per locale. Each call
   gets a fresh i18n instance, so eight pages cannot leak a language into one another. */
export const createLandingApp = (locale = 'en') => {
  const app = createSSRApp(LandingPage)
  app.use(createLandingI18n(locale))
  return app
}
