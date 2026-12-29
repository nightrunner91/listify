import { useAuthStore } from '@/stores/auth.store'

/* Browsers always talk to the same-origin /api. In production server.mjs proxies it to the API,
   so the httpOnly refresh cookie stays first-party instead of being blocked as a third-party
   cookie when the API lives on another host. */
let API_BASE = import.meta.env.DEV
  ? (import.meta.env.VITE_API_URL || 'http://localhost:3001/api')
  : '/api'
if (API_BASE && !API_BASE.startsWith('http') && !API_BASE.startsWith('/')) {
  API_BASE = `https://${API_BASE}`
}
if (API_BASE.endsWith('/')) {
  API_BASE = API_BASE.slice(0, -1)
}
if (API_BASE && !API_BASE.endsWith('/api')) {
  API_BASE = `${API_BASE}/api`
}

export function getApiBaseUrl() {
  return API_BASE
}

export class ApiError extends Error {
  constructor(status, message, code) {
    super(message)
    this.status = status
    this.code = code
  }
}

async function handleResponse(response) {
  if (response.status === 204) return null

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.message || response.statusText,
      data?.error || 'UNKNOWN'
    )
  }

  return data
}

/**
 * Core API fetch wrapper with automatic token refresh on 401.
 * Handles concurrent requests safely via the store's refresh lock.
 */
export async function apiClient(endpoint, options = {}) {
  const authStore = useAuthStore()

  const url = `${API_BASE}${endpoint}`
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  const headers = {
    ...(options.body !== undefined && !isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...options.headers,
  }

  if (authStore.accessToken) {
    headers['Authorization'] = `Bearer ${authStore.accessToken}`
  }

  const fetchOptions = {
    ...options,
    headers,
    credentials: 'include',
  }

  let response = await fetch(url, fetchOptions)

  if (response.status === 401 && endpoint !== '/auth/refresh' && endpoint !== '/auth/login') {
    try {
      // The refresh token lives in an httpOnly cookie; the store only holds the access token.
      const refreshed = await authStore.refresh()
      if (refreshed) {
        headers['Authorization'] = `Bearer ${authStore.accessToken}`
        response = await fetch(url, {
          ...fetchOptions,
          headers,
        })
      } else {
        throw new ApiError(401, 'Session expired. Please log in again.', 'UNAUTHORIZED')
      }
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw new ApiError(401, 'Session expired. Please log in again.', 'UNAUTHORIZED')
    }
  }

  return handleResponse(response)
}

export const api = {
  get: (endpoint, options) => apiClient(endpoint, {
    ...options,
    method: 'GET' 
  }),
  post: (endpoint, data, options) => apiClient(endpoint, {
    ...options,
    method: 'POST',
    body: (typeof FormData !== 'undefined' && data instanceof FormData) ? data : JSON.stringify(data)
  }),
  put: (endpoint, data, options) => apiClient(endpoint, {
    ...options,
    method: 'PUT',
    body: JSON.stringify(data) 
  }),
  patch: (endpoint, data, options) => apiClient(endpoint, {
    ...options,
    method: 'PATCH',
    body: JSON.stringify(data) 
  }),
  delete: (endpoint, data, options) => {
    const opts = {
      ...options,
      method: 'DELETE' 
    }
    if (data) opts.body = JSON.stringify(data)
    return apiClient(endpoint, opts)
  },
}
