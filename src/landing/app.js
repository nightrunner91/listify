import { createSSRApp } from 'vue'
import LandingPage from './LandingPage.vue'

/* One factory for the build: entry-server.js renders it to a string. The browser entry chooses
   hydration or a fresh mount itself, depending on whether the prerendered markup is in the page. */
export const createLandingApp = () => createSSRApp(LandingPage)
