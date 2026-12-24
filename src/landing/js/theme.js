/* The theme control. The page's theme is one attribute on <html>, resolved before paint by the
   bootstrap in index.html; this module owns the button, storage and the cabinet sync.

   The cabinet's three modes are the contract: `theme` holds 'light', 'dark' or 'system' (missing
   reads as light here). 'system' follows prefers-color-scheme. A click picks an explicit side,
   stores it in the same key and, when the visitor is signed in, saves it to /api/settings so the
   cabinet opens on the same choice. On load the saved account setting comes back the other way,
   and a change in another tab arrives through the storage event. */
import { tClient } from '../i18n.js'
import {
  THEME_KEY,
  isThemeMode,
  readThemeMode,
  resolveTheme,
  writeThemeMode
} from '@/utils/theme.js'
import {
  getAccountTheme,
  setAccountTheme
} from '@/utils/theme-sync.js'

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

apply(read())

/* The switch moves the whole palette, so it is crossfaded rather than cut: one root snapshot, the
   same 200ms the kit's menus open on. A browser without the API, reduced motion or the page's motion
   switch keeps the plain swap. */
const flip = () => {
  const next = other(read())
  const commit = () => {
    revision += 1
    apply(next, next)
    void setAccountTheme(next)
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

/* The cabinet's restoreTheme writes the account setting into localStorage; when it changes there,
   keep this page — and any other open landing tab — on the same side immediately. */
const onStorage = event => {
  if (event.key !== THEME_KEY) return
  const mode = isThemeMode(event.newValue) ? event.newValue : 'light'
  revision += 1
  apply(resolve(mode))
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
  if (root.dataset.theme === next) return
  revision += 1
  apply(next)
}

async function syncFromAccount() {
  const atStart = revision
  const mode = await getAccountTheme()
  if (!mode || revision !== atStart) return
  if (readThemeMode() === mode && root.dataset.theme === resolve(mode)) return
  apply(resolve(mode), mode)
}

addEventListener('storage', onStorage)
addEventListener('pageshow', resync)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) resync()
})
scheme.addEventListener?.('change', onSchemeChange)

void syncFromAccount()
