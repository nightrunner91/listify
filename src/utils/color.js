/**
 * Returns a readable text colour (black or white) for a hex background.
 *
 * @param {string} color Hex colour, with or without leading "#".
 * @param {string} dark Contrasting colour for light backgrounds.
 * @param {string} light Contrasting colour for dark backgrounds.
 * @returns {string}
 */
export function getContrastTextColor(color, dark = '#000000', light = '#ffffff') {
  if (typeof color !== 'string') return light

  let hex = color.trim().replace('#', '')
  if (hex.length === 3) {
    hex = hex.split('').map(char => char + char).join('')
  }
  if (!/^[0-9a-f]{6}$/i.test(hex)) return light

  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255

  return luminance > 0.5 ? dark : light
}
