import {
  createRouter,
  createWebHashHistory,
  createWebHistory
} from 'vue-router'
import RecordsPage from '@/views/RecordsPage.vue'
import StartingPage from '@/views/StartingPage.vue'
import PublicProfilePage from '@/views/PublicProfilePage.vue'
import { sanitizeRedirect } from '@/features/auth/redirect.js'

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
      component: () => import('@/views/auth/LoginView.vue'),
      meta: {
        requiresAuth: false,
        title: 'auth.login.tabTitle' 
      }
    },
    {
      path: '/register',
      name: 'Register',
      component: () => import('@/views/auth/RegisterView.vue'),
      meta: {
        requiresAuth: false,
        title: 'auth.register.tabTitle' 
      }
    },
    {
      path: '/auth/google/callback',
      name: 'GoogleOAuthCallback',
      component: () => import('@/views/auth/OAuthCallbackView.vue'),
      meta: {
        requiresAuth: false,
        title: 'auth.login.tabTitle'
      }
    },
    {
      path: '/oauth/consent',
      name: 'OAuthConsent',
      component: () => import('@/views/OAuthConsentView.vue'),
      meta: {
        requiresAuth: true,
        layout: 'blank',
        title: 'oauthConsent.title'
      }
    },
    {
      path: '/collections',
      name: 'Collections',
      component: () => import('@/views/PublicDirectoryPage.vue'),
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
            tag: 'music',
            title: 'categories.music',
            thing: 'Music',
          }
        },
        {
          path: '/custom/:id',
          name: 'CustomList',
          component: () => import('@/views/CustomListPage.vue'),
          meta: {
            requiresAuth: true,
            tag: 'custom',
            title: 'store.customListName',
            thing: 'Item',
            isCustom: true
          }
        },
        {
          path: '/settings',
          name: 'Settings',
          component: () => import('@/views/SettingsPage.vue'),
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
              component: () => import('@/features/settings/components/SettingsProfileSection.vue'),
            },
            {
              path: 'appearance',
              name: 'SettingsAppearance',
              component: () => import('@/features/settings/components/SettingsAppearanceSection.vue'),
            },
            {
              path: 'privacy',
              name: 'SettingsPrivacy',
              component: () => import('@/features/settings/components/SettingsPrivacySection.vue'),
            },
            {
              path: 'import-export',
              redirect: { name: 'SettingsImport' },
            },
            {
              path: 'import',
              name: 'SettingsImport',
              component: () => import('@/features/settings/components/SettingsImportSection.vue'),
            },
            {
              path: 'export',
              name: 'SettingsExport',
              component: () => import('@/features/settings/components/SettingsExportSection.vue'),
            },
            {
              path: 'mcp',
              name: 'SettingsMcp',
              component: () => import('@/features/settings/components/SettingsMcpSection.vue'),
            },
          ],
        },
        {
          path: '/about',
          name: 'About',
          component: () => import('@/views/AboutPage.vue'),
          meta: {
            requiresAuth: true,
            tag: 'about',
            title: 'categories.about',
          }
        },
      ]
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'NotFound',
      component: () => import('@/views/NotFoundPage.vue'),
      meta: {
        requiresAuth: true,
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

router.beforeEach(async (to, from, next) => {
  const authStore = useAuthStore()

  if (!authStore.isInitialized) {
    await new Promise(resolve => {
      const unwatch = authStore.$subscribe((_, state) => {
        if (state.isInitialized) {
          unwatch()
          resolve()
        }
      })
    })
  }

  if (to.meta.requiresAuth !== false && !authStore.user) {
    next({
      name: 'Login',
      query: { redirect: to.fullPath },
    })
  } else if ((to.path === '/login' || to.path === '/register') && authStore.user) {
    next(sanitizeRedirect(to.query.redirect, '/'))
  } else {
    next()
  }
})

router.afterEach((to, from) => {
  if (isProfileTabChange(to, from)) return
  window.scrollTo(0, 0)
  scrollContentToTopFn?.()
})

export default router
