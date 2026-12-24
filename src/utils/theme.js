/* The theme contract shared by the landing and the cabinet. One storage key, the same three modes,
   and one rule turning a mode into what the page paints. */

export const THEME_KEY = 'theme'
export const THEME_MODES = ['light', 'dark', 'system']

export const isThemeMode = value => THEME_MODES.includes(value)

export const resolveTheme = (mode, prefersDark) => (
  mode === 'dark' || (mode === 'system' && prefersDark) ? 'dark' : 'light'
)

export function readThemeMode() {
  try {
    const value = localStorage.getItem(THEME_KEY)
    return isThemeMode(value) ? value : null
  } catch {
    return null
  }
}

export function writeThemeMode(mode) {
  try {
    localStorage.setItem(THEME_KEY, mode)
    return true
  } catch {
    return false
  }
}
