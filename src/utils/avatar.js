/**
 * DiceBear avatar URL built from the fields stored on a user profile.
 * Matches the options the avatar picker writes.
 *
 * @param {Object|null} user
 * @returns {string}
 */
export function avatarUrl(user) {
  if (!user) return ''
  const style = user.avatarStyle || 'adventurer-neutral'
  const seed = user.avatarSeed || 'default'
  const options = user.avatarOptions || {}
  const query = new URLSearchParams({
    seed,
    flip: (options.flip ?? false).toString(),
    rotate: (options.rotate ?? 0).toString(),
    scale: (options.scale ?? 100).toString(),
  })
  return `https://api.dicebear.com/9.x/${style}/svg?${query.toString()}`
}
