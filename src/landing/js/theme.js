/* The theme and appearance control. The page's theme is one attribute on <html>, resolved before
   paint by the bootstrap in index.html; this module owns the button, storage and the account sync
   for theme, motion and language.

   The cabinet's contract is shared: `theme` holds 'light', 'dark' or 'system' (missing reads as
   light here), `motion` holds 'on' or 'off' (missing means animations on), and `ly_i18n_locale`
   holds the interface language. The same choices are saved to /api/settings so the cabinet,
   public collection pages and the landing all open on the same ones. */
import {
  tClient, resolveDocumentLocale 
} from '../i18n.js'
import { landingLocaleCodes } from '../locales.mjs'
import {
  THEME_KEY,
  isThemeMode,
  readThemeMode,
  resolveTheme,
  writeThemeMode
} from '@/utils/theme.js'
import {
  MOTION_KEY,
  MOTION_OFF,
  MOTION_ON,
  readMotionPreference,
  readMotionSetting,
  writeMotionPreference
} from '@/utils/motion.js'
import {
  getAccountSettings,
  setAccountSettings
} from '@/utils/theme-sync.js'
import { writeLocaleCookie } from '@/utils/locale-cookie.js'

const LOCALE_KEY = 'ly_i18n_locale'
const PENDING_LOCALE_KEY = 'listify_locale_pending'

const readStoredLocale = () => {
  try {
    const value = localStorage.getItem(LOCALE_KEY)
    return landingLocaleCodes.includes(value) ? value : null
  } catch {
    return null
  }
}

const writeStoredLocale = code => {
  try {
    localStorage.setItem(LOCALE_KEY, code)
  } catch { /* private mode: the navigation still lands on the chosen language */ }
  writeLocaleCookie(code)
}

/* Keep the server-visible copy of an already stored choice in step: a visitor who saved a
   language before the cookie existed still needs the root request to redirect on the server. */
const storedAtStart = readStoredLocale()
if (storedAtStart) writeStoredLocale(storedAtStart)

const readPendingLocale = () => {
  try {
    return sessionStorage.getItem(PENDING_LOCALE_KEY)
  } catch {
    return null
  }
}

const clearPendingLocale = () => {
  try {
    sessionStorage.removeItem(PENDING_LOCALE_KEY)
  } catch { /* private mode */ }
}

const localePath = code => (code === 'en' ? '/' : `/${code}/`)

const navigateToLocale = code => {
  const current = resolveDocumentLocale()
  if (current === code) return
  const url = new URL(location.href)
  const segments = url.pathname.split('/').filter(Boolean)
  if (segments.length && landingLocaleCodes.includes(segments[0])) segments.shift()
  url.pathname = localePath(code) + segments.join('/')
  location.replace(url.href)
}

const root = document.documentElement
const button = document.querySelector('[data-theme-toggle]')
const meta = document.querySelector('meta[name="theme-color"]')
const scheme = matchMedia('(prefers-color-scheme: dark)')

/* `theme` is the stored preference; what gets painted is either it or, for 'system', the OS side */
const readMode = () => readThemeMode() || 'light'
const resolve = mode => resolveTheme(mode, scheme.matches)
const read = () => resolve(readMode())

const other = mode => (mode === 'dark' ? 'light' : 'dark')

/* Bumped whenever the visitor or another tab changes what the page shows, so a settings request
   that started before the change cannot land afterwards and undo it. */
let revision = 0

/* The button names the current theme and the next one. The full sentence lives in the landing
   catalog, because Russian inflects both halves and stitching an adjective into "Switch to …"
   cannot be right in every language. */
const label = mode => tClient(mode === 'dark' ? 'landing.nav.themeDark' : 'landing.nav.themeLight')

function apply(mode, persist = null) {
  const flipped = root.dataset.theme !== mode
  root.dataset.theme = mode
  /* system.js derives the page's tone from --p-bg once on load and the dark closing band reads it;
     a switch moves the palette under that mark, so it is kept in step here */
  root.dataset.tone = mode

  /* the browser chrome follows the page's own paper colour, read from the token, not repeated here */
  if (meta) {
    const paper = getComputedStyle(root).getPropertyValue('--p-bg').trim()
    if (paper) meta.setAttribute('content', paper)
  }

  if (button) {
    const text = label(mode)
    button.setAttribute('aria-label', text)
    button.setAttribute('title', text)
    button.dataset.theme = mode
  }

  /* backgrounds.js measured the light palette on load; hand it the new one */
  window.tasteBackgrounds?.detect?.()

  if (persist) writeThemeMode(persist)

  /* Anything that froze palette values instead of reading them per frame (the bento's demos, which
     animate colours) redraws on this. Not fired for the first call, where the bootstrap in index.html
     has already set the same attribute and the page has not drawn anything yet. */
  if (flipped) root.dispatchEvent(new CustomEvent('themechange', { detail: { theme: mode } }))
}

/* The boot-time capability gate (landing-motion-auto.js) records its reason on <html>. A visitor
   who explicitly chose motion ("on") overrides it; an absent or "off" choice respects the gate. */
const motionAutoOff = () => Boolean(root.dataset.motionAuto) && readMotionSetting() !== MOTION_ON

function applyMotion(off) {
  const effective = off || motionAutoOff()
  root.dataset.motion = effective ? MOTION_OFF : ''
  if (effective) root.classList.add('m-enter-done')
  window.dispatchEvent(new CustomEvent('motionchange', { detail: { off: effective } }))
}

apply(read())
applyMotion(readMotionPreference())

/* The switch moves the whole palette, so it is crossfaded rather than cut: one root snapshot, the
   same 200ms the kit's menus open on. A browser without the API, reduced motion or the page's motion
   switch keeps the plain swap. */
const flip = () => {
  const next = other(read())
  const commit = () => {
    revision += 1
    apply(next, next)
    void setAccountSettings({ theme: next })
  }
  const cut = root.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches
  if (cut || !document.startViewTransition) {
    commit()
    return
  }
  /* a second click while the first fade runs skips that fade (its ready rejects); the catch keeps
     the console clean, the palette still lands where the last click asked */
  document.startViewTransition(commit).ready.catch(() => {})
}

button?.addEventListener('click', flip)

const onStorage = event => {
  if (event.key === THEME_KEY) {
    const mode = isThemeMode(event.newValue) ? event.newValue : 'light'
    revision += 1
    apply(resolve(mode))
    return
  }
  if (event.key === MOTION_KEY) {
    const off = event.newValue === MOTION_OFF
    applyMotion(off)
    /* Reload once so every script (hero entrance, demos, Lenis) starts from the new switch. */
    location.reload()
    return
  }
  if (event.key === LOCALE_KEY && landingLocaleCodes.includes(event.newValue)) {
    navigateToLocale(event.newValue)
  }
}

const onSchemeChange = () => {
  if (readMode() !== 'system') return
  revision += 1
  apply(resolve('system'))
}

/* bfcache restores this page without replaying storage events that happened while it was frozen */
const resync = () => {
  const mode = readMode()
  const next = resolve(mode)
  if (root.dataset.theme !== next) {
    revision += 1
    apply(next)
  }
  const off = readMotionPreference()
  if ((root.dataset.motion === MOTION_OFF) !== (off || motionAutoOff())) applyMotion(off)
}

async function syncFromAccount() {
  const atStart = revision
  const settings = await getAccountSettings()
  if (!settings) return

  const mode = isThemeMode(settings.theme) ? settings.theme : null
  if (mode && revision === atStart) {
    if (readThemeMode() !== mode || root.dataset.theme !== resolve(mode)) {
      apply(resolve(mode), mode)
    }
  }

  let needsReload = false
  if (typeof settings.reduceMotion === 'boolean') {
    const wasOff = readMotionPreference()
    const off = settings.reduceMotion
    if (off !== wasOff) {
      writeMotionPreference(off)
      applyMotion(off)
      needsReload = true
    }
  }

  const serverLocale = landingLocaleCodes.includes(settings.locale) ? settings.locale : null
  if (serverLocale) {
    const current = resolveDocumentLocale()
    const pending = readPendingLocale()
    const stored = readStoredLocale()
    if (pending && pending === current && pending !== serverLocale) {
      /* The visitor just picked a language here; the PUT can still be in flight. Keep the local
         choice and let the account catch up instead of bouncing the page back. */
      if (stored !== current) writeStoredLocale(current)
      clearPendingLocale()
      void setAccountSettings({ locale: current })
    } else if (serverLocale !== current || stored !== serverLocale) {
      if (stored !== serverLocale) writeStoredLocale(serverLocale)
      clearPendingLocale()
      navigateToLocale(serverLocale)
      return
    } else if (pending) {
      clearPendingLocale()
    }
  }

  if (needsReload) {
    /* Reload so every script starts from the account's motion choice (and stops anything running). */
    location.reload()
  }
}

addEventListener('storage', onStorage)
addEventListener('pageshow', resync)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) resync()
})
scheme.addEventListener?.('change', onSchemeChange)

void syncFromAccount()
