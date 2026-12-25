/**
 * MyShows public profile import service.
 *
 * MyShows has no file export. Its public JSON-RPC v3 API returns a profile's
 * shows, watched movies and movie watchlist by login without OAuth. Nothing is
 * persisted here: shows become `tvshows` records, movies become `films` records.
 */
import {
  createImportError,
  MAX_EXTERNAL_RECORDS,
  normalizeScore,
} from './import.service.js'

export const MYSHOWS_MOVIES_UNAVAILABLE_WARNING = 'MYSHOWS_MOVIES_UNAVAILABLE'
export const MYSHOWS_TRUNCATED_WARNING = 'RECORDS_TRUNCATED'

const MYSHOWS_RPC_URL = 'https://myshows.me/v3/rpc/'
const LOGIN_RE = /^[A-Za-z0-9_.-]{1,100}$/
const PAGE_SIZE = 100
const MAX_PAGES = 200

const SHOW_STATUS_MAP = {
  watching: 'watching_now',
  later: 'plan_to_watch',
  finished: 'watched_all',
  cancelled: 'dropped',
}

function invalidProfile() {
  return createImportError(
    400,
    'MYSHOWS_PROFILE_INVALID',
    'MyShows profile link or login is invalid',
  )
}

function notFoundError(login) {
  return createImportError(
    404,
    'MYSHOWS_PROFILE_NOT_FOUND',
    `MyShows user "${login}" was not found`,
  )
}

function hiddenProfileError() {
  return createImportError(
    422,
    'MYSHOWS_PROFILE_HIDDEN',
    'MyShows profile is hidden. Make the profile public and try again.',
  )
}

function upstreamError(message = 'MyShows API is unavailable right now') {
  return createImportError(502, 'MYSHOWS_UPSTREAM_ERROR', message)
}

function rateLimitedError() {
  return createImportError(
    503,
    'MYSHOWS_RATE_LIMITED',
    'MyShows API rate limit exceeded, please try again later',
  )
}

const defaultSleep = ms => new Promise(resolve => setTimeout(resolve, ms))

/**
 * Parse a MyShows profile URL or login.
 *
 * @param {string} input
 * @returns {string} MyShows login
 */
export function parseMyShowsProfileInput(input) {
  if (typeof input !== 'string') throw invalidProfile()
  let value = input.trim()
  if (!value) throw invalidProfile()

  if (/^(www\.)?myshows\.me(\/|$)/i.test(value)) {
    value = `https://${value}`
  }

  if (/^https?:\/\//i.test(value)) {
    let url
    try {
      url = new URL(value)
    } catch {
      throw invalidProfile()
    }
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    if (host !== 'myshows.me') throw invalidProfile()

    const segments = url.pathname.split('/').filter(Boolean)
    if (segments.length !== 1) throw invalidProfile()

    let login
    try {
      login = decodeURIComponent(segments[0])
    } catch {
      throw invalidProfile()
    }
    if (!LOGIN_RE.test(login)) throw invalidProfile()
    return login
  }

  if (!LOGIN_RE.test(value)) throw invalidProfile()
  return value
}

function mapRpcError(error, login) {
  const code = Number(error?.code)
  const message = String(error?.message ?? '')
  if (code === 403 || /hidden|private/i.test(message)) return hiddenProfileError()
  if (code === 404) return notFoundError(login)
  return upstreamError()
}

async function myshowsRpc(method, params, {
  login,
  endpoint = MYSHOWS_RPC_URL,
  fetchImpl = fetch,
  timeoutMs = 10_000,
  retries = 2,
  retryDelayMs = 300,
  sleep = defaultSleep,
} = {}) {
  const body = JSON.stringify([{
    jsonrpc: '2.0',
    method,
    params,
    id: 1,
  }])

  let lastError = null
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) await sleep(retryDelayMs * attempt)

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    let response
    try {
      response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Accept-Language': 'en',
        },
        body,
        signal: controller.signal,
      })
    } catch {
      lastError = upstreamError()
      continue
    } finally {
      clearTimeout(timer)
    }

    if (response.status === 429) {
      lastError = rateLimitedError()
      continue
    }
    if (response.status >= 500) {
      lastError = upstreamError()
      continue
    }
    if (!response.ok) {
      throw upstreamError(`MyShows API returned HTTP ${response.status}`)
    }

    let payload
    try {
      payload = await response.json()
    } catch {
      lastError = upstreamError()
      continue
    }

    const item = Array.isArray(payload) ? payload[0] : payload
    if (!item || typeof item !== 'object') {
      lastError = upstreamError()
      continue
    }
    if (item.error) {
      throw mapRpcError(item.error, login)
    }
    return item.result
  }

  if (lastError) throw lastError
  throw upstreamError()
}

function cleanTitle(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

function parseYear(value) {
  const year = Number(value)
  if (!Number.isInteger(year) || year < 1800 || year > 2200) return ''
  return String(year)
}

function formatTitle(title, year) {
  const value = parseYear(year)
  return value ? `${title} (${value})` : title
}

function parseScore(value) {
  if (typeof value === 'number') return normalizeScore(value)
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value.trim().replace(',', '.'))
    if (Number.isFinite(parsed)) return normalizeScore(parsed)
  }
  return 0
}

/**
 * Normalize the `profile.Shows` response into `tvshows` records.
 * Episode progress, watch dates and rewatch counts are ignored.
 */
export function normalizeMyShowsShows(items) {
  const records = []
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || typeof item !== 'object') continue
    const show = item.show
    if (!show || typeof show !== 'object') continue

    const title = cleanTitle(show.title) || cleanTitle(show.titleOriginal)
    if (!title) continue

    const label = SHOW_STATUS_MAP[String(item.watchStatus ?? '').trim().toLowerCase()]
    if (!label) continue

    records.push({
      category: 'tvshows',
      title: formatTitle(title, show.year).slice(0, 500),
      label,
      score: parseScore(item.rating),
      liked: false,
      season: null,
      episode: null,
    })
  }
  return records
}

/**
 * Normalize a movies list response into `films` records.
 * `watched` selects the comment/watch status; public responses do not expose
 * per-user ratings or favourites, so they are only mapped when present.
 */
export function normalizeMyShowsMovies(items, watched = true) {
  const label = watched ? 'watched' : 'plan_to_watch'
  const records = []
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || typeof item !== 'object') continue

    const title = cleanTitle(item.title) || cleanTitle(item.titleOriginal)
    if (!title) continue

    const userMovie = item.userMovie && typeof item.userMovie === 'object'
      ? item.userMovie
      : {}

    records.push({
      category: 'films',
      title: formatTitle(title, item.year).slice(0, 500),
      label,
      score: parseScore(userMovie.rating),
      liked: userMovie.isFavorite === true,
      season: null,
      episode: null,
    })
  }
  return records
}

async function fetchMoviePages(method, login, options) {
  const items = []
  let previousSignature = null

  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await myshowsRpc(method, {
      login,
      page,
      pageSize: PAGE_SIZE,
    }, {
      ...options,
      login,
    })
    if (!Array.isArray(result) || result.length === 0) break

    const signature = `${result.length}:${result[0]?.id ?? ''}`
    if (signature === previousSignature) break
    previousSignature = signature

    items.push(...result)
    if (items.length >= MAX_EXTERNAL_RECORDS) break
  }

  return items
}

/**
 * Fetch and normalize a public MyShows profile.
 *
 * @param {string} profile - MyShows login or profile URL
 * @param {Object} [options]
 * @param {Function} [options.fetchImpl]
 * @returns {Promise<{ records: Object[], warnings: string[] }>}
 */
export async function fetchMyShowsLibrary(profile, options = {}) {
  const login = parseMyShowsProfileInput(profile)
  const requestOptions = {
    ...options,
    login 
  }

  const showsResult = await myshowsRpc('profile.Shows', { login }, requestOptions)
  const showRecords = normalizeMyShowsShows(
    Array.isArray(showsResult) ? showsResult : [],
  )

  const warnings = []
  let movieRecords = []
  try {
    const watched = await fetchMoviePages(
      'profile.WatchedMovies',
      login,
      requestOptions,
    )
    const unwatched = await fetchMoviePages(
      'profile.UnwatchedMovies',
      login,
      requestOptions,
    )
    movieRecords = [
      ...normalizeMyShowsMovies(watched, true),
      ...normalizeMyShowsMovies(unwatched, false),
    ]
  } catch {
    warnings.push(MYSHOWS_MOVIES_UNAVAILABLE_WARNING)
  }

  let records = [...showRecords, ...movieRecords]
  if (records.length > MAX_EXTERNAL_RECORDS) {
    records = records.slice(0, MAX_EXTERNAL_RECORDS)
    warnings.push(MYSHOWS_TRUNCATED_WARNING)
  }

  return {
    records,
    warnings,
  }
}
