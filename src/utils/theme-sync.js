/* The landing's side of the per-user appearance settings. The cabinet uses the API client with a
   Pinia store; the landing has neither, so it talks to the same /api/settings endpoint directly.
   The refresh token lives in an httpOnly cookie, so the landing keeps the access token in memory
   for this page and asks /auth/refresh for a fresh one when needed. The stored profile is only a
   hint that a session may exist. */

import { isThemeMode } from './theme.js'
import { publicApiBase } from './public-api.js'

const USER_KEY = 'listify_user'

const readStorage = key => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

const hasSession = () => Boolean(readStorage(USER_KEY))

let accessToken = null

async function refreshAccessToken() {
  try {
    const response = await fetch(`${publicApiBase()}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: '{}',
    })
    if (!response.ok) return null
    const data = await response.json()
    if (!data?.accessToken) return null
    accessToken = data.accessToken
    return accessToken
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
    let token = accessToken || await refreshAccessToken()
    if (!token) return null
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
