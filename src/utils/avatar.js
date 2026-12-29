import { getApiBaseUrl } from '@/api/client'
import {
  avatarInitials,
  buildAvatarUrl,
} from './avatar-url.mjs'

export { avatarInitials }

/**
 * Self-hosted avatar URL built from the fields stored on a user profile.
 * Matches the options the avatar picker writes.
 *
 * @param {Object|null} user
 * @returns {string}
 */
export function avatarUrl(user) {
  if (!user) return ''
  return buildAvatarUrl({
    style: user.avatarStyle,
    seed: user.avatarSeed,
    options: user.avatarOptions || {},
    apiBase: getApiBaseUrl(),
  })
}
