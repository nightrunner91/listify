/**
 * Helpers for endpoints that work without authentication.
 * The public profile page keeps its own copy for historical reasons; new
 * public pages should use this module.
 */

export function publicApiBase() {
  let apiBase = import.meta.env.DEV
    ? (import.meta.env.VITE_API_URL || 'http://localhost:3001/api')
    : '/api'
  if (apiBase && !apiBase.startsWith('http') && !apiBase.startsWith('/')) apiBase = `https://${apiBase}`
  if (apiBase.endsWith('/')) apiBase = apiBase.slice(0, -1)
  if (apiBase && !apiBase.endsWith('/api')) apiBase = `${apiBase}/api`
  return apiBase
}

/**
 * GET a public API path and return parsed JSON.
 * Throws an Error with a `status` property on non-2xx responses.
 *
 * @param {string} path
 * @returns {Promise<any>}
 */
export async function publicGet(path) {
  const response = await fetch(`${publicApiBase()}${path}`, { headers: { Accept: 'application/json' } })
  if (!response.ok) {
    const error = new Error(`Request failed with ${response.status}`)
    error.status = response.status
    throw error
  }
  return response.json()
}
