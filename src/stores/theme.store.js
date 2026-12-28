/**
 * @module useThemeStore
 * @description This store manages the application's theme state, supporting light, dark, and system modes.
 */

import { ref } from 'vue'
import { defineStore } from 'pinia'
import { darkTheme } from 'naive-ui'
import {
  darkThemeOverrides,
  lightThemeOverrides
} from '@/theme.config'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth.store'
import {
  THEME_KEY,
  isThemeMode,
  readThemeMode,
  resolveTheme,
  writeThemeMode
} from '@/utils/theme'
import {
  setI18nLanguage, isSupportedLocale, LOCALE_KEY 
} from '@/i18n'
import {
  MOTION_KEY,
  MOTION_OFF,
  applyMotionPreference,
  readMotionPreference,
  writeMotionPreference
} from '@/utils/motion'

export const useThemeStore = defineStore('theme', () => {
  /** @description Media query to watch for system color scheme changes */
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')

  /** @type {import('vue').Ref<Object|null>} */
  const currentTheme = ref(null)
  
  /** 
   * @type {import('vue').Ref<string>} 
   * @description Current theme mode: 'light', 'dark', or 'system'
   */
  const themeMode = ref('system')

  /** @type {import('vue').Ref<boolean>} */
  const reduceMotion = ref(readMotionPreference())

  applyMotionPreference(reduceMotion.value)

  /**
   * @function categoryColor
   * @description Returns the themed color for a specific category tag
   * @param {string} tag - Category tag
   * @returns {string} Hex color
   */
  const categoryColor = (tag) => (
    currentTheme.value
      ? darkThemeOverrides.Categories[`${tag}Color`]
      : lightThemeOverrides.Categories[`${tag}Color`]
  )

  /**
   * @function applyThemeMode
   * @description Internal logic to apply a theme mode and update the body class
   * @param {string} mode - 'light', 'dark', or 'system'
   */
  function applyThemeMode(mode) {
    themeMode.value = mode

    /* same rule as the landing: 'system' follows the OS, an unknown value falls back to light */
    const prefersDark = window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
    const resolved = resolveTheme(mode, prefersDark)
    currentTheme.value = resolved === 'dark' ? darkTheme : null
    document.documentElement.dataset.theme = resolved

    applyBodyClassname()
  }

  /**
   * @function setTheme
   * @async
   * @description Public method to change the theme mode, persisting it to localStorage and the API
   * @param {string} mode - 'light', 'dark', or 'system'
   */
  async function setTheme(mode) {
    if (!isThemeMode(mode)) return
    applyThemeMode(mode)

    // Save to local storage as fallback
    writeThemeMode(mode)

    // Save to API if authenticated
    const authStore = useAuthStore()
    if (authStore.user) {
      try {
        await api.put('/settings', { theme: mode })
      } catch (e) {
        // ignore errors
      }
    }
  }

  /**
   * @function setLocale
   * @description Applies and persists the interface language in localStorage and the account settings
   * @param {string} locale
   */
  async function setLocale(locale) {
    if (!isSupportedLocale(locale)) return false
    const applied = await setI18nLanguage(locale)
    if (!applied) return false

    const authStore = useAuthStore()
    if (authStore.user) {
      api.put('/settings', { locale }).catch(() => {})
    }
    return true
  }

  /**
   * @function setReduceMotion
   * @description Applies and persists the user's animation preference
   * @param {boolean} disabled
   */
  function setReduceMotion(disabled) {
    const next = Boolean(disabled)
    reduceMotion.value = next
    writeMotionPreference(next)
    applyMotionPreference(next)

    const authStore = useAuthStore()
    if (authStore.user) {
      api.put('/settings', { reduceMotion: next }).catch(() => {})
    }
  }

  /**
   * @function applyBodyClassname
   * @description Adds or removes the 'dark' class from the body element
   */
  function applyBodyClassname() {
    const body = document.querySelector('body')
    if (currentTheme.value) {
      body?.classList.add('dark')
    } else {
      body?.classList.remove('dark')
    }
  }

  /* Paint the stored/system theme synchronously during store creation, before the first Vue render.
     The account settings request below can take a while; waiting for it would flash the light theme
     even though the preloader already painted the dark one. */
  applyThemeMode(readThemeMode() || 'system')

  /**
   * @function restoreTheme
   * @async
   * @description Restores the saved theme mode from API or localStorage on app startup
   */
  async function restoreTheme() {
    let savedTheme = readThemeMode() || 'system'

    // If authenticated, try to fetch from API
    const authStore = useAuthStore()
    if (authStore.user && authStore.accessToken) {
      try {
        const settings = await api.get('/settings')
        if (isThemeMode(settings.theme)) {
          savedTheme = settings.theme
          writeThemeMode(savedTheme)
          if (savedTheme !== themeMode.value) applyThemeMode(savedTheme)
        }
        if (isSupportedLocale(settings.locale)) {
          await setI18nLanguage(settings.locale)
        }
        if (typeof settings.reduceMotion === 'boolean') {
          reduceMotion.value = settings.reduceMotion
          writeMotionPreference(settings.reduceMotion)
          applyMotionPreference(settings.reduceMotion)
        }
      } catch (e) {
        // use local fallback
      }
    } else if (savedTheme !== themeMode.value) {
      applyThemeMode(savedTheme)
    }
  }

  // Side effects (Watchers / Event listeners)
  mediaQuery.addEventListener('change', () => {
    if (themeMode.value === 'system') {
      applyThemeMode('system')
    }
  })

  /* the landing writes the same key; follow a change made in that tab (and a bfcache restore that
     missed the storage event while this page was frozen) */
  const syncStoredTheme = () => {
    const stored = readThemeMode()
    if (stored && stored !== themeMode.value) applyThemeMode(stored)
  }
  window.addEventListener('storage', event => {
    if (event.key === THEME_KEY && isThemeMode(event.newValue) && event.newValue !== themeMode.value) {
      applyThemeMode(event.newValue)
    }
    if (event.key === LOCALE_KEY && isSupportedLocale(event.newValue)) {
      setI18nLanguage(event.newValue)
    }
    if (event.key === MOTION_KEY) {
      const disabled = event.newValue === MOTION_OFF
      reduceMotion.value = disabled
      applyMotionPreference(disabled)
    }
  })
  window.addEventListener('pageshow', syncStoredTheme)

  return {
    currentTheme,
    themeMode,
    categoryColor,
    reduceMotion,
    setTheme,
    setLocale,
    setReduceMotion,
    restoreTheme,
  }
})
