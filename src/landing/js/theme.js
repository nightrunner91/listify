/* The theme control. The page's theme is one attribute on <html>, resolved before paint by the
   bootstrap in index.html; this module owns the button and the storage.

   Two modes only: light and dark, starting light. The key is still `theme`, the one
   src/stores/theme.store.js writes, so a choice made here opens the app in the same theme. A value
   the landing does not understand (the cabinet's own "system", or nothing at all) reads as light;
   the landing never overwrites it until the visitor picks a side. */
import { tClient } from '../i18n.js'

const KEY = 'theme'
const root = document.documentElement
const button = document.querySelector('[data-theme-toggle]')
const meta = document.querySelector('meta[name="theme-color"]')

const read = () => {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

const other = mode => (mode === 'dark' ? 'light' : 'dark')

/* The button names the current theme and the next one. The full sentence lives in the landing
   catalog, because Russian inflects both halves and stitching an adjective into "Switch to …"
   cannot be right in every language. */
const label = mode => tClient(mode === 'dark' ? 'landing.nav.themeDark' : 'landing.nav.themeLight')

function apply(mode, save) {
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

  if (save) {
    try { localStorage.setItem(KEY, mode) } catch { /* private mode: the choice lasts the visit */ }
  }

  /* Anything that froze palette values instead of reading them per frame (the bento's demos, which
     animate colours) redraws on this. Not fired for the first call, where the bootstrap in index.html
     has already set the same attribute and the page has not drawn anything yet. */
  if (flipped) root.dispatchEvent(new CustomEvent('themechange', { detail: { theme: mode } }))
}

apply(read(), false)

/* The switch moves the whole palette, so it is crossfaded rather than cut: one root snapshot, the
   same 200ms the kit's menus open on. A browser without the API, reduced motion or the page's motion
   switch keeps the plain swap. */
const flip = () => {
  const next = other(read())
  const cut = root.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches
  if (cut || !document.startViewTransition) {
    apply(next, true)
    return
  }
  /* a second click while the first fade runs skips that fade (its ready rejects); the catch keeps
     the console clean, the palette still lands where the last click asked */
  document.startViewTransition(() => apply(next, true)).ready.catch(() => {})
}

button?.addEventListener('click', flip)
