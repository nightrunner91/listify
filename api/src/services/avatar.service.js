import { createHash } from 'node:crypto'
import { createAvatar } from '@dicebear/core'
import * as adventurer from '@dicebear/adventurer'
import * as adventurerNeutral from '@dicebear/adventurer-neutral'
import * as avataaars from '@dicebear/avataaars'
import * as avataaarsNeutral from '@dicebear/avataaars-neutral'
import * as bigEars from '@dicebear/big-ears'
import * as bigEarsNeutral from '@dicebear/big-ears-neutral'
import * as bigSmile from '@dicebear/big-smile'
import * as bottts from '@dicebear/bottts'
import * as botttsNeutral from '@dicebear/bottts-neutral'
import * as croodles from '@dicebear/croodles'
import * as croodlesNeutral from '@dicebear/croodles-neutral'
import * as funEmoji from '@dicebear/fun-emoji'
import * as icons from '@dicebear/icons'
import * as identicon from '@dicebear/identicon'
import * as initials from '@dicebear/initials'
import * as lorelei from '@dicebear/lorelei'
import * as loreleiNeutral from '@dicebear/lorelei-neutral'
import * as micah from '@dicebear/micah'
import * as miniavs from '@dicebear/miniavs'
import * as notionists from '@dicebear/notionists'
import * as openPeeps from '@dicebear/open-peeps'
import * as personas from '@dicebear/personas'
import * as pixelArt from '@dicebear/pixel-art'
import * as pixelArtNeutral from '@dicebear/pixel-art-neutral'
import * as rings from '@dicebear/rings'
import * as shapes from '@dicebear/shapes'
import * as thumbs from '@dicebear/thumbs'

/* Every style the avatar picker offered in any version, so profiles saved with an older style
   keep rendering. New profiles default to adventurer-neutral. */
export const AVATAR_STYLES = Object.freeze({
  adventurer,
  'adventurer-neutral': adventurerNeutral,
  avataaars,
  'avataaars-neutral': avataaarsNeutral,
  'big-ears': bigEars,
  'big-ears-neutral': bigEarsNeutral,
  'big-smile': bigSmile,
  bottts,
  'bottts-neutral': botttsNeutral,
  croodles,
  'croodles-neutral': croodlesNeutral,
  'fun-emoji': funEmoji,
  icons,
  identicon,
  initials,
  lorelei,
  'lorelei-neutral': loreleiNeutral,
  micah,
  miniavs,
  notionists,
  'open-peeps': openPeeps,
  personas,
  'pixel-art': pixelArt,
  'pixel-art-neutral': pixelArtNeutral,
  rings,
  shapes,
  thumbs,
})

const DEFAULT_STYLE = 'adventurer-neutral'
const DEFAULT_SEED = 'default'
const CACHE_LIMIT = 500
const svgCache = new Map()

export function hasAvatarStyle(style) {
  return typeof style === 'string' && Object.hasOwn(AVATAR_STYLES, style)
}

function parseNumber(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

/** Match the picker's ranges so a hand-edited URL cannot ask for absurd transforms. */
export function normalizeAvatarOptions(options = {}) {
  const flipValue = options.flip
  const flip = flipValue === true || flipValue === 1 || flipValue === 'true' || flipValue === '1'
  const rotate = clamp(parseNumber(options.rotate, 0), -360, 360)
  const scale = clamp(parseNumber(options.scale, 100), 0, 200)
  return {
    flip,
    rotate,
    scale,
  }
}

/**
 * Render an avatar SVG deterministically from the fields stored on a profile.
 * The URL contains every input, so a rendered SVG is immutable; results are
 * also kept in a small in-memory cache to avoid regenerating popular avatars.
 */
export function renderAvatar({
  style, seed, options = {}
} = {}) {
  const resolvedStyle = hasAvatarStyle(style) ? style : DEFAULT_STYLE
  const resolvedSeed = typeof seed === 'string' && seed.length > 0 ? seed : DEFAULT_SEED
  const normalized = normalizeAvatarOptions(options)
  const cacheKey = `${resolvedStyle}\0${resolvedSeed}\0${normalized.flip ? 1 : 0}\0${normalized.rotate}\0${normalized.scale}`

  const cached = svgCache.get(cacheKey)
  if (cached) {
    svgCache.delete(cacheKey)
    svgCache.set(cacheKey, cached)
    return cached
  }

  const svg = createAvatar(AVATAR_STYLES[resolvedStyle], {
    seed: resolvedSeed,
    flip: normalized.flip,
    rotate: normalized.rotate,
    scale: normalized.scale,
  }).toString()
  const etag = `W/"${createHash('sha256').update(svg).digest('base64url').slice(0, 16)}"`
  const entry = {
    svg,
    etag,
  }

  if (svgCache.size >= CACHE_LIMIT) {
    const oldest = svgCache.keys().next().value
    svgCache.delete(oldest)
  }
  svgCache.set(cacheKey, entry)
  return entry
}
