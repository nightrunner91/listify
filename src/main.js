import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import i18n, { initI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth.store'
import { sanitizeRedirect } from '@/features/auth/redirect.js'
import { loadCabinetLayout } from '@/components/layout/ly-cabinet-layout/load'

/** fonts and stylesheets */
import '@/assets/styles/nightvue.scss'
import 'vue-virtual-scroller/dist/vue-virtual-scroller.css'
import 'flag-icons/css/flag-icons.min.css'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(i18n)

const authStore = useAuthStore()

const localeReady = initI18n()
const authReady = authStore.fetchMe()

/* Start resolving the initial route alongside the locale catalog. The HTML preloader stays on
   screen until both are ready (and until the cabinet frame for a protected URL is in memory), so
   the first paint is the finished page rather than a blank or half-built shell. */
app.use(router)
const routeReady = router.isReady().then(async (route) => {
  if (route.meta.requiresAuth === true && route.meta.layout !== 'blank') {
    try {
      await loadCabinetLayout()
    } catch {
      /* the async layout component will report the failure */
    }
  }
  return route
})

/* Settings/About/404 do not need the collection, so let the preloader cover the session check for
   them too. The page then opens directly with no spinner-then-content flicker. Collection pages
   keep the early mount and show their content spinner while records load. */
const routeAuthReady = routeReady.then(route => (
  route.meta.requiresAuth === true &&
  route.meta.layout !== 'blank' &&
  route.meta.needsRecords !== true
    ? authReady
    : null
))

Promise.allSettled([localeReady, routeReady, routeAuthReady]).then(() => {
  app.mount('#app')

  authReady.then(async () => {
    await router.isReady()
    const current = router.currentRoute.value

    if (!authStore.user) {
      if (current.meta.requiresAuth !== false) {
        await router.replace({
          name: 'Login',
          query: current.fullPath && current.fullPath !== '/' ? { redirect: current.fullPath } : {},
        })
      }
      return
    }

    if (current.name === 'Login' || current.name === 'Register') {
      await router.replace(sanitizeRedirect(current.query.redirect, '/'))
    }
  })
})
