import {
  createRouter,
  createWebHashHistory,
  createWebHistory
} from 'vue-router'
import { sanitizeRedirect } from '@/features/auth/redirect.js'
import { loadCabinetLayout } from '@/components/layout/ly-cabinet-layout/load'

const LoginView = () => import('@/views/auth/LoginView.vue')
const RegisterView = () => import('@/views/auth/RegisterView.vue')
const OAuthCallbackView = () => import('@/views/auth/OAuthCallbackView.vue')
const OAuthConsentView = () => import('@/views/OAuthConsentView.vue')
const PublicDirectoryPage = () => import('@/views/PublicDirectoryPage.vue')
const PublicProfilePage = () => import('@/views/PublicProfilePage.vue')
const RecordsPage = () => import('@/views/RecordsPage.vue')
const StartingPage = () => import('@/views/StartingPage.vue')
const CustomListPage = () => import('@/views/CustomListPage.vue')
const SettingsPage = () => import('@/views/SettingsPage.vue')
const SettingsProfileSection = () => import('@/features/settings/components/SettingsProfileSection.vue')
const SettingsAppearanceSection = () => import('@/features/settings/components/SettingsAppearanceSection.vue')
const SettingsPrivacySection = () => import('@/features/settings/components/SettingsPrivacySection.vue')
const SettingsImportSection = () => import('@/features/settings/components/SettingsImportSection.vue')
const SettingsExportSection = () => import('@/features/settings/components/SettingsExportSection.vue')
const SettingsMcpSection = () => import('@/features/settings/components/SettingsMcpSection.vue')
const AboutPage = () => import('@/views/AboutPage.vue')
const NotFoundPage = () => import('@/views/NotFoundPage.vue')

const cabinetRouteLoaders = [
  StartingPage,
  RecordsPage,
  CustomListPage,
  SettingsPage,
  SettingsProfileSection,
  SettingsAppearanceSection,
  SettingsPrivacySection,
  SettingsImportSection,
  SettingsExportSection,
  SettingsMcpSection,
  AboutPage,
  NotFoundPage,
]

const routePreloaders = {
  Start: StartingPage,
  Games: RecordsPage,
  TVShows: RecordsPage,
  Films: RecordsPage,
  Anime: RecordsPage,
  Manga: RecordsPage,
  Books: RecordsPage,
  Music: RecordsPage,
  CustomList: CustomListPage,
  SettingsProfile: SettingsProfileSection,
  SettingsAppearance: SettingsAppearanceSection,
  SettingsPrivacy: SettingsPrivacySection,
  SettingsImport: SettingsImportSection,
  SettingsExport: SettingsExportSection,
  SettingsMcp: SettingsMcpSection,
  About: AboutPage,
}

/* Menu hover/focus warms the chunk before the click lands; the full cabinet set is warmed once the
   current page is idle so a first visit to a settings section or About does not wait on the network. */
export function preloadRouteByName(name) {
  if (name === 'Settings' || name === 'SettingsProfile') SettingsPage().catch(() => {})
  routePreloaders[name]?.().catch(() => {})
}

let cabinetRoutesPreloaded = false

export function preloadCabinetRoutes() {
  if (cabinetRoutesPreloaded) return
  cabinetRoutesPreloaded = true
  cabinetRouteLoaders.forEach(load => load().catch(() => {}))
}

/** @description Tab switches inside one public profile keep their own scroll alignment */
function isProfileTabChange(to, from) {
  return (
    to.name === 'PublicProfile' &&
    from.name === 'PublicProfile' &&
    to.params.identifier === from.params.identifier &&
    to.query.tab !== from.query.tab
  )
}

/* The cabinet keeps hash routing under /cabinet/. Public profiles and the directory are real URLs
   served by server.mjs with server-rendered metadata, so those documents use web history instead;
   internal router-links then stay on clean URLs. */
const cleanPublicPath = typeof window !== 'undefined' && (
  window.location.pathname === '/collections' ||
  window.location.pathname === '/collections/' ||
  window.location.pathname.startsWith('/u/') ||
  window.location.pathname.startsWith('/profile/') ||
  window.location.pathname.startsWith('/user/') ||
  window.location.pathname === '/community' ||
  window.location.pathname === '/community/'
)

const router = createRouter({
  history: cleanPublicPath
    ? createWebHistory(import.meta.env.BASE_URL)
    : createWebHashHistory(import.meta.env.BASE_URL),
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (isProfileTabChange(to, from)) return false
    return {
      top: 0,
      left: 0
    }
  },
  routes: [
    {
      path: '/login',
      name: 'Login',
      component: LoginView,
      meta: {
        requiresAuth: false,
        title: 'auth.login.tabTitle' 
      }
    },
    {
      path: '/register',
      name: 'Register',
      component: RegisterView,
      meta: {
        requiresAuth: false,
        title: 'auth.register.tabTitle' 
      }
    },
    {
      path: '/auth/google/callback',
      name: 'GoogleOAuthCallback',
      component: OAuthCallbackView,
      meta: {
        requiresAuth: false,
        title: 'auth.login.tabTitle'
      }
    },
    {
      path: '/oauth/consent',
      name: 'OAuthConsent',
      component: OAuthConsentView,
      meta: {
        requiresAuth: true,
        needsRecords: false,
        layout: 'blank',
        title: 'oauthConsent.title'
      }
    },
    {
      path: '/collections',
      name: 'Collections',
      component: PublicDirectoryPage,
      meta: {
        requiresAuth: false,
        isPublic: true,
        title: 'directory.title'
      }
    },
    {
      // Legacy redirect — keep old /community links working
      path: '/community',
      redirect: '/collections'
    },
    {
      path: '/u/:identifier',
      name: 'PublicProfile',
      component: PublicProfilePage,
      meta: {
        requiresAuth: false,
        isPublic: true,
        title: 'Listify'
      }
    },
    {
      // Legacy redirect — keep old /profile/ links working
      path: '/profile/:identifier',
      redirect: to => ({ path: `/u/${to.params.identifier}` })
    },
    {
      // Legacy redirect
      path: '/user/:id',
      redirect: to => ({ path: `/u/${to.params.id}` })
    },
    {
      path: '/',
      name: 'Home',
      redirect: '/start',
      children: [
        {
          path: '/start',
          name: 'Start',
          component: StartingPage,
          meta: {
            requiresAuth: true,
            needsRecords: true,
            tag: 'start',
            title: 'categories.start',
          }
        },
        {
          path: '/games',
          name: 'Games',
          component: RecordsPage,
          meta: {
            requiresAuth: true,
            needsRecords: true,
            tag: 'games',
            title: 'categories.games',
            thing: 'Game',
          }
        },
        {
          path: '/tvshows',
          name: 'TVShows',
          component: RecordsPage,
          meta: {
            requiresAuth: true,
            needsRecords: true,
            tag: 'tvshows',
            title: 'categories.tvshows',
            thing: 'TV Show'
          }
        },
        {
          path: '/films',
          name: 'Films',
          component: RecordsPage,
          meta: {
            requiresAuth: true,
            needsRecords: true,
            tag: 'films',
            title: 'categories.films',
            thing: 'Film',
          }
        },
        {
          path: '/anime',
          name: 'Anime',
          component: RecordsPage,
          meta: {
            requiresAuth: true,
            needsRecords: true,
            tag: 'anime',
            title: 'categories.anime',
            thing: 'Anime'
          }
        },
        {
          path: '/manga',
          name: 'Manga',
          component: RecordsPage,
          meta: {
            requiresAuth: true,
            needsRecords: true,
            tag: 'manga',
            title: 'categories.manga',
            thing: 'Manga'
          }
        },
        {
          path: '/books',
          name: 'Books',
          component: RecordsPage,
          meta: {
            requiresAuth: true,
            needsRecords: true,
            tag: 'books',
            title: 'categories.books',
            thing: 'Book',
          }
        },
        {
          path: '/music',
          name: 'Music',
          component: RecordsPage,
          meta: {
            requiresAuth: true,
            needsRecords: true,
            tag: 'music',
            title: 'categories.music',
            thing: 'Music',
          }
        },
        {
          path: '/custom/:id',
          name: 'CustomList',
          component: CustomListPage,
          meta: {
            requiresAuth: true,
            needsRecords: true,
            tag: 'custom',
            title: 'store.customListName',
            thing: 'Item',
            isCustom: true
          }
        },
        {
          path: '/settings',
          name: 'Settings',
          component: SettingsPage,
          redirect: '/settings/profile',
          meta: {
            requiresAuth: true,
            tag: 'settings',
            title: 'settings.title',
          },
          children: [
            {
              path: 'profile',
              name: 'SettingsProfile',
              component: SettingsProfileSection,
              meta: { needsRecords: true },
            },
            {
              path: 'appearance',
              name: 'SettingsAppearance',
              component: SettingsAppearanceSection,
              meta: { needsRecords: false },
            },
            {
              path: 'privacy',
              name: 'SettingsPrivacy',
              component: SettingsPrivacySection,
              meta: { needsRecords: true },
            },
            {
              path: 'import-export',
              redirect: { name: 'SettingsImport' },
            },
            {
              path: 'import',
              name: 'SettingsImport',
              component: SettingsImportSection,
              meta: { needsRecords: false },
            },
            {
              path: 'export',
              name: 'SettingsExport',
              component: SettingsExportSection,
              meta: { needsRecords: true },
            },
            {
              path: 'mcp',
              name: 'SettingsMcp',
              component: SettingsMcpSection,
              meta: { needsRecords: false },
            },
          ],
        },
        {
          path: '/about',
          name: 'About',
          component: AboutPage,
          meta: {
            requiresAuth: true,
            needsRecords: false,
            tag: 'about',
            title: 'categories.about',
          }
        },
      ]
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'NotFound',
      component: NotFoundPage,
      meta: {
        requiresAuth: true,
        needsRecords: false,
        hideHeader: true,
        title: 'notFound.title'
      }
    },
  ]
})

import { useAuthStore } from '@/stores/auth.store'

let scrollContentToTopFn = null

export function setScrollContentToTop(fn) {
  scrollContentToTopFn = fn
}

router.beforeEach((to, from, next) => {
  const authStore = useAuthStore()

  /* Until the session check finishes the route can resolve and paint its shell; App and main
     gate protected content on authStore.isInitialized and redirect once the answer is known. */
  if (!authStore.isInitialized) {
    next()
    return
  }

  const requiresAuth = to.meta.requiresAuth !== false
  if (requiresAuth && !authStore.user) {
    next({
      name: 'Login',
      query: { redirect: to.fullPath },
    })
  } else if ((to.path === '/login' || to.path === '/register') && authStore.user) {
    next(sanitizeRedirect(to.query.redirect, '/'))
  } else if (to.meta.requiresAuth === true && to.meta.layout !== 'blank') {
    /* Keep the old page on screen until the cabinet frame is ready, then swap everything at once. */
    loadCabinetLayout().then(() => next(), () => next())
  } else {
    next()
  }
})

let cabinetPrefetchScheduled = false

function scheduleCabinetPrefetch() {
  if (cabinetPrefetchScheduled || typeof window === 'undefined') return
  cabinetPrefetchScheduled = true
  /* Give the current page its first seconds of loading and interaction first: the menu and settings
     nav also warm the target chunk on hover/focus/pointerdown, so only a cold tap needs this. */
  window.setTimeout(() => {
    if (document.visibilityState === 'hidden') return
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(() => preloadCabinetRoutes(), { timeout: 2000 })
    } else {
      preloadCabinetRoutes()
    }
  }, 5000)
}

router.afterEach((to, from) => {
  if (to.meta.requiresAuth === true) scheduleCabinetPrefetch()
  if (isProfileTabChange(to, from)) return
  window.scrollTo(0, 0)
  scrollContentToTopFn?.()
})

export default router
