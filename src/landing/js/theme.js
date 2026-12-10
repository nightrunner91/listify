/* The theme control. The page's theme is one attribute on <html>, resolved before paint by the
   bootstrap in index.html; this module owns the button, the storage and the system listener.
   The key and the three modes are the cabinet's own (src/stores/theme.store.js), so a choice made
   here opens the app in the same theme and the other way round. */
const KEY = 'theme'
const ORDER = ['light', 'dark', 'system']
const root = document.documentElement
const button = document.querySelector('[data-theme-toggle]')
const meta = document.querySelector('meta[name="theme-color"]')
const media = matchMedia('(prefers-color-scheme: dark)')

const readMode = () => {
  try {
    const saved = localStorage.getItem(KEY)
    return ORDER.includes(saved) ? saved : 'system'
  } catch {
    return 'system'
  }
}

const resolve = mode => (mode === 'dark' || (mode === 'system' && media.matches) ? 'dark' : 'light')

const label = (mode, theme) => {
  const current = mode === 'system' ? `system (${theme})` : mode
  const next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length]
  return `Theme: ${current}. Switch to ${next}`
}

function apply(mode, save) {
  const theme = resolve(mode)
  root.dataset.theme = theme
  root.dataset.themeMode = mode

  /* the browser chrome follows the page's own paper colour, read from the token, not repeated here */
  if (meta) {
    const paper = getComputedStyle(root).getPropertyValue('--p-bg').trim()
    if (paper) meta.setAttribute('content', paper)
  }

  if (button) {
    const text = label(mode, theme)
    button.setAttribute('aria-label', text)
    button.setAttribute('title', text)
    button.dataset.mode = mode
  }

  /* backgrounds.js measured the light palette on load; hand it the dark one */
  window.tasteBackgrounds?.detect?.()

  if (save) {
    try { localStorage.setItem(KEY, mode) } catch { /* private mode: the choice lasts the visit */ }
  }
}

apply(readMode(), false)

button?.addEventListener('click', () => {
  const next = ORDER[(ORDER.indexOf(readMode()) + 1) % ORDER.length]
  apply(next, true)
})

media.addEventListener('change', () => {
  if (readMode() === 'system') apply('system', false)
})
