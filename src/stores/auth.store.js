import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  api, ApiError, getApiBaseUrl
} from '@/api/client'

const STORAGE_KEY_USER = 'listify_user'
const LEGACY_STORAGE_KEYS = ['listify_access_token', 'listify_refresh_token']

function loadStoredUser() {
  try {
    for (const key of LEGACY_STORAGE_KEYS) localStorage.removeItem(key)
    const user = localStorage.getItem(STORAGE_KEY_USER)
    return user ? JSON.parse(user) : null
  } catch {
    return null
  }
}

function saveUserToStorage(user) {
  try {
    if (user) localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user))
    else localStorage.removeItem(STORAGE_KEY_USER)
  } catch {
    // Private mode: the in-memory session still works until reload.
  }
}

function isAuthError(error) {
  return error instanceof ApiError && error.status === 401
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref(loadStoredUser())
  const accessToken = ref(null)
  const isInitialized = ref(false)

  // Prevents concurrent refresh attempts
  let refreshPromise = null

  function setUser(u, token) {
    user.value = u
    accessToken.value = token
    saveUserToStorage(u)
  }

  function logoutLocally() {
    user.value = null
    accessToken.value = null
    saveUserToStorage(null)
    refreshPromise = null
  }

  async function login(email, password) {
    const data = await api.post('/auth/login', {
      email,
      password 
    })
    setUser(data.user, data.accessToken)
    return data
  }

  async function register(email, password, extra = {}) {
    const data = await api.post('/auth/register', {
      email,
      password,
      ...extra
    })
    setUser(data.user, data.accessToken)
    return data
  }

  async function fetchAuthProviders() {
    try {
      return await api.get('/auth/providers')
    } catch {
      return {
        google: false,
        captcha: false
      }
    }
  }

  function loginWithGoogle() {
    window.location.assign(`${getApiBaseUrl()}/auth/google`)
  }

  async function exchangeGoogleCode(code) {
    const data = await api.post('/auth/google/exchange', { code })
    setUser(data.user, data.accessToken)
    return data
  }

  async function logout() {
    try {
      await api.post('/auth/logout')
    } catch {
      // Ignore errors on logout
    } finally {
      logoutLocally()
    }
  }

  async function fetchMe() {
    try {
      /* The access token lives only in memory, so after a reload restore the session through the
         httpOnly refresh cookie first. This also avoids a guaranteed 401 on every anonymous visit. */
      if (!accessToken.value) {
        const refreshed = await refresh()
        if (!refreshed) return false
      }
      const userData = await api.get('/auth/me')
      user.value = userData
      saveUserToStorage(userData)
      return true
    } catch (error) {
      if (isAuthError(error)) {
        logoutLocally()
        return false
      }
      // For network errors or server errors, keep the stored profile hint.
      return false
    } finally {
      isInitialized.value = true
    }
  }

  async function refresh() {
    // If a refresh is already in progress, return that promise
    if (refreshPromise) return refreshPromise

    refreshPromise = (async () => {
      try {
        const data = await api.post('/auth/refresh', {})
        if (!data?.accessToken) return false
        accessToken.value = data.accessToken
        return true
      } catch (error) {
        // Only logout on actual auth failures, not transient errors
        if (isAuthError(error)) {
          logoutLocally()
        }
        return false
      } finally {
        refreshPromise = null
      }
    })()

    return refreshPromise
  }

  async function updateProfile(profileData) {
    const updated = await api.patch('/users/profile', profileData)
    user.value = updated
    saveUserToStorage(updated)
    return true
  }

  return {
    user,
    accessToken,
    isInitialized,
    login,
    register,
    fetchAuthProviders,
    loginWithGoogle,
    exchangeGoogleCode,
    logout,
    logoutLocally,
    fetchMe,
    refresh,
    updateProfile,
  }
})
