import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import { renderAvatar } from './avatar.service.js'

const DEFAULT_BACKGROUND = '#0AC0C0'
const WIDTH = 1200
const HEIGHT = 630
const CACHE_LIMIT = 200
const imageCache = new Map()

const FONT_FILES = [
  fileURLToPath(new URL('../assets/fonts/OnestRegular.ttf', import.meta.url)),
  fileURLToPath(new URL('../assets/fonts/OnestBold.ttf', import.meta.url)),
]

const escapeXml = value => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;')

/** Accept only solid hex colours from the profile; anything else falls back to the default. */
export function normalizeShareColor(value) {
  if (typeof value !== 'string') return DEFAULT_BACKGROUND
  const raw = value.trim().replace(/^#/, '')
  const hex = raw.length === 3
    ? raw.split('').map(char => char + char).join('')
    : raw
  return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex.toUpperCase()}` : DEFAULT_BACKGROUND
}

/** Black or white, whichever reads better on the profile colour. Mirrors src/utils/color.js. */
export function contrastTextColor(color) {
  const hex = normalizeShareColor(color).slice(1)
  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.5 ? '#000000' : '#FFFFFF'
}

function truncate(value, maxLength) {
  const text = String(value ?? '').trim()
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength - 1).trimEnd()}…`
}

function avatarInnerSvg(svg) {
  return svg
    .replace(/<\?xml[\s\S]*?\?>/i, '')
    .replace(/^<svg\b[^>]*>/i, '')
    .replace(/<\/svg>\s*$/i, '')
}

function buildCardSvg({
  user,
  avatar,
  background,
  textColor,
}) {
  const displayName = truncate(user.username || user.handle || 'Listify', 20) || 'Listify'
  const handle = user.handle ? truncate(`@${user.handle}`, 32) : ''
  const ringColor = textColor === '#000000' ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.24)'
  const chipColor = textColor === '#000000' ? 'rgba(0, 0, 0, 0.1)' : 'rgba(255, 255, 255, 0.16)'
  const avatarX = 92
  const avatarY = 169
  const avatarSize = 292
  const avatarRadius = avatarSize / 2
  const avatarCenterX = avatarX + avatarRadius
  const avatarCenterY = avatarY + avatarRadius
  const textX = 456

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <radialGradient id="glow" cx="16%" cy="14%" r="64%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="shade" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.12"/>
    </linearGradient>
    <clipPath id="avatarClip">
      <circle cx="${avatarCenterX}" cy="${avatarCenterY}" r="${avatarRadius - 6}"/>
    </clipPath>
    <filter id="avatarShadow" x="-20%" y="-20%" width="140%" height="150%">
      <feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#000000" flood-opacity="0.2"/>
    </filter>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="${background}"/>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#glow)"/>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#shade)"/>
  <circle cx="${WIDTH - 60}" cy="${HEIGHT - 40}" r="230" fill="${chipColor}" opacity="0.55"/>
  <circle cx="${WIDTH - 200}" cy="30" r="120" fill="${chipColor}" opacity="0.3"/>

  <g font-family="Onest, sans-serif" fill="${textColor}">
    <text x="92" y="92" font-size="28" font-weight="700" opacity="0.9">Listify</text>

    <g filter="url(#avatarShadow)">
      <circle cx="${avatarCenterX}" cy="${avatarCenterY}" r="${avatarRadius}" fill="#ffffff" fill-opacity="0.94"/>
      <circle cx="${avatarCenterX}" cy="${avatarCenterY}" r="${avatarRadius - 2}" fill="none" stroke="${ringColor}" stroke-width="4"/>
    </g>
    <g clip-path="url(#avatarClip)">
      <svg x="${avatarX}" y="${avatarY}" width="${avatarSize}" height="${avatarSize}" viewBox="0 0 100 100">
        ${avatarInnerSvg(avatar)}
      </svg>
    </g>

    <text x="${textX}" y="292" font-size="58" font-weight="700" letter-spacing="-0.5">${escapeXml(displayName)}</text>
    ${handle ? `<text x="${textX}" y="346" font-size="30" font-weight="400" opacity="0.84">${escapeXml(handle)}</text>` : ''}
  </g>
</svg>`
}

/**
 * Render the public profile share card used as the profile's Open Graph image.
 * The card uses the user's avatar and profile background colour.
 */
export function renderProfileShareImage(user = {}) {
  const background = normalizeShareColor(user.backgroundColor)
  const textColor = contrastTextColor(background)
  const avatar = renderAvatar({
    style: user.avatarStyle,
    seed: user.avatarSeed || user.handle || String(user.id || 'default'),
    options: user.avatarOptions || {},
  }).svg
  const cacheKey = createHash('sha256')
    .update(JSON.stringify({
      username: user.username || '',
      handle: user.handle || '',
      background,
      avatar,
    }))
    .digest('base64url')

  const cached = imageCache.get(cacheKey)
  if (cached) {
    imageCache.delete(cacheKey)
    imageCache.set(cacheKey, cached)
    return cached
  }

  const svg = buildCardSvg({
    user,
    avatar,
    background,
    textColor,
  })
  const png = new Resvg(svg, {
    fitTo: {
      mode: 'width',
      value: WIDTH,
    },
    font: {
      fontFiles: FONT_FILES,
      loadSystemFonts: false,
      defaultFontFamily: 'Onest',
    },
  }).render().asPng()
  const etag = `W/"${createHash('sha256').update(png).digest('base64url').slice(0, 16)}"`
  const entry = {
    png: Buffer.from(png),
    etag,
  }

  if (imageCache.size >= CACHE_LIMIT) {
    const oldest = imageCache.keys().next().value
    imageCache.delete(oldest)
  }
  imageCache.set(cacheKey, entry)
  return entry
}
