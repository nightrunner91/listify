export const DEFAULT_AVATAR_STYLE = 'adventurer-neutral'
export const DEFAULT_AVATAR_SEED = 'default'

/** Normalise the avatar options the picker stores (flip, rotate, scale). */
export function normalizeAvatarOptions(options = {}) {
  const rotate = Number(options.rotate ?? 0)
  const scale = Number(options.scale ?? 100)
  return {
    flip: Boolean(options.flip),
    rotate: Number.isFinite(rotate) ? rotate : 0,
    scale: Number.isFinite(scale) ? scale : 100,
  }
}

/**
 * Build the self-hosted avatar URL served by the Listify API.
 *
 * @param {Object} params
 * @param {string} [params.style]
 * @param {string} [params.seed]
 * @param {Object} [params.options]
 * @param {string} [params.apiBase]
 * @returns {string}
 */
export function buildAvatarUrl({
  style,
  seed,
  options = {},
  apiBase = '/api',
} = {}) {
  const resolvedStyle = style || DEFAULT_AVATAR_STYLE
  const resolvedSeed = seed || DEFAULT_AVATAR_SEED
  const normalized = normalizeAvatarOptions(options)
  const query = new URLSearchParams({
    flip: normalized.flip.toString(),
    rotate: normalized.rotate.toString(),
    scale: normalized.scale.toString(),
  })
  const base = String(apiBase || '/api').replace(/\/+$/, '')
  return `${base}/avatars/${encodeURIComponent(resolvedStyle)}/${encodeURIComponent(resolvedSeed)}.svg?${query.toString()}`
}

/** First character shown when an avatar image cannot be loaded. */
export function avatarInitials(user) {
  const name = String(user?.username || user?.email || user?.handle || '').trim()
  return name ? name.charAt(0).toUpperCase() : '?'
}
