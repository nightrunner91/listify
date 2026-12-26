/* The landing's side of the per-user appearance settings. The cabinet uses the API client with a
   Pinia store; the landing has neither, so it talks to the same /api/settings endpoint directly,
   reading the tokens the cabinet stores on this origin and refreshing an expired access token
   once. */

import { isThemeMode } from './theme.js'
import { publicApiBase } from './public-api.js'

const ACCESS_KEY = 'listify_access_token'
const REFRESH_KEY = 'listify_refresh_token'

const readStorage = key => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

const writeStorage = (key, value) => {
  try {
    localStorage.setItem(key, value)
  } catch { /* private mode: the in-memory call still has the value */ }
}

const hasSession = () => Boolean(readStorage(ACCESS_KEY) || readStorage(REFRESH_KEY))

async function refreshAccessToken() {
  const refreshToken = readStorage(REFRESH_KEY)
  if (!refreshToken) return null
  try {
    const response = await fetch(`${publicApiBase()}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ refreshToken }),
    })
    if (!response.ok) return null
    const data = await response.json()
    if (!data?.accessToken) return null
    writeStorage(ACCESS_KEY, data.accessToken)
    if (data.refreshToken) writeStorage(REFRESH_KEY, data.refreshToken)
    return data.accessToken
  } catch {
    return null
  }
}

async function requestSettings(options = {}) {
  if (!hasSession()) return null

  const send = token => fetch(`${publicApiBase()}/settings`, {
    method: options.method || 'GET',
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    credentials: 'include',
    body: options.body ? JSON.stringify(options.body) : undefined,
    keepalive: Boolean(options.keepalive),
  })

  try {
    let token = readStorage(ACCESS_KEY)
    let response = await send(token)
    if (response.status === 401) {
      token = await refreshAccessToken()
      if (!token) return null
      response = await send(token)
    }
    if (!response.ok) return null
    return response.json()
  } catch {
    return null
  }
}

export async function getAccountSettings() {
  return requestSettings()
}

export async function setAccountSettings(payload, { keepalive = false } = {}) {
  if (!payload || typeof payload !== 'object') return false
  const data = await requestSettings({
    method: 'PUT',
    body: payload,
    keepalive,
  })
  return Boolean(data)
}

export async function getAccountTheme() {
  const data = await requestSettings()
  return isThemeMode(data?.theme) ? data.theme : null
}

export async function setAccountTheme(mode) {
  if (!isThemeMode(mode)) return false
  return setAccountSettings({ theme: mode })
}

export async function setAccountLocale(locale, options) {
  return setAccountSettings({ locale }, options)
}

export async function setAccountMotion(reduceMotion, options) {
  return setAccountSettings({ reduceMotion: Boolean(reduceMotion) }, options)
}
