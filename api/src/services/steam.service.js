/**
 * Steam library import service.
 *
 * Resolves a public Steam profile to a SteamID64, fetches the owned games
 * (and recently played games for the "playing now" status) and normalizes
 * them into Listify records. Nothing is persisted here.
 */
import { createImportError } from './import.service.js'

const STEAM_API_BASE = 'https://api.steampowered.com'
const STEAM_ID64_RE = /^\d{17}$/
const VANITY_RE = /^[A-Za-z0-9_-]{2,64}$/

export const STEAM_RECENT_PLAYED_WARNING = 'RECENT_PLAYED_UNAVAILABLE'

function invalidProfile() {
  return createImportError(400, 'STEAM_PROFILE_INVALID', 'Steam profile link, SteamID64 or vanity name is invalid')
}

/**
 * Parse user input: a Steam profile URL, a SteamID64 or a vanity name.
 *
 * @param {string} input
 * @returns {{ type: 'steamid', steamid: string } | { type: 'vanity', vanity: string }}
 */
export function parseSteamProfileInput(input) {
  if (typeof input !== 'string') throw invalidProfile()
  const value = input.trim()
  if (!value) throw invalidProfile()

  if (STEAM_ID64_RE.test(value)) {
    return {
      type: 'steamid',
      steamid: value 
    }
  }

  let urlValue = value
  if (/^(www\.)?steamcommunity\.com\//i.test(urlValue)) {
    urlValue = `https://${urlValue}`
  }

  if (/^https?:\/\//i.test(urlValue)) {
    let url
    try {
      url = new URL(urlValue)
    } catch {
      throw invalidProfile()
    }
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    if (host !== 'steamcommunity.com') throw invalidProfile()

    const segments = url.pathname.split('/').filter(Boolean)
    if (segments[0]?.toLowerCase() === 'profiles' && segments[1]) {
      const steamid = segments[1]
      if (STEAM_ID64_RE.test(steamid)) {
        return {
          type: 'steamid',
          steamid 
        }
      }
      throw invalidProfile()
    }
    if (segments[0]?.toLowerCase() === 'id' && segments[1]) {
      const vanity = segments[1]
      if (VANITY_RE.test(vanity)) {
        return {
          type: 'vanity',
          vanity 
        }
      }
      throw invalidProfile()
    }
    throw invalidProfile()
  }

  if (VANITY_RE.test(value)) {
    return {
      type: 'vanity',
      vanity: value 
    }
  }

  throw invalidProfile()
}

function upstreamError(message = 'Steam API is unavailable right now') {
  return createImportError(502, 'STEAM_UPSTREAM_ERROR', message)
}

function rateLimitedError() {
  return createImportError(503, 'STEAM_RATE_LIMITED', 'Steam API rate limit exceeded, please try again later')
}

const defaultSleep = ms => new Promise(resolve => setTimeout(resolve, ms))

async function steamRequest(endpoint, params, {
  apiKey,
  fetchImpl = fetch,
  timeoutMs = 10_000,
  retries = 2,
  retryDelayMs = 300,
  sleep = defaultSleep,
} = {}) {
  const url = new URL(`${STEAM_API_BASE}${endpoint}`)
  url.searchParams.set('key', apiKey)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value))
  }

  let lastError = null
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      await sleep(retryDelayMs * attempt)
    }

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    let response
    try {
      response = await fetchImpl(url.toString(), { signal: controller.signal })
    } catch (error) {
      lastError = error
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
      throw upstreamError(`Steam API returned HTTP ${response.status}`)
    }

    try {
      return await response.json()
    } catch (error) {
      lastError = error
      continue
    }
  }

  if (lastError?.code === 'STEAM_RATE_LIMITED') throw lastError
  throw upstreamError()
}

/**
 * Resolve a profile input to a SteamID64.
 */
export async function resolveSteamId(input, options = {}) {
  const parsed = parseSteamProfileInput(input)
  if (parsed.type === 'steamid') return parsed.steamid

  const data = await steamRequest('/ISteamUser/ResolveVanityURL/v1/', {
    vanityurl: parsed.vanity,
    format: 'json',
  }, options)

  const response = data?.response
  if (response?.success === 1 && typeof response.steamid === 'string' && STEAM_ID64_RE.test(response.steamid)) {
    return response.steamid
  }
  throw invalidProfile()
}

/**
 * Normalize owned games and recently played games into Listify records.
 * Recently played games that are not in the owned list are ignored.
 */
export function normalizeSteamGames(ownedGames, recentGames = []) {
  const recentAppIds = new Set()
  for (const game of recentGames || []) {
    if (game && game.appid != null) recentAppIds.add(Number(game.appid))
  }

  const records = []
  for (const game of ownedGames || []) {
    if (!game || typeof game.name !== 'string') continue
    const title = game.name.trim()
    if (!title) continue
    const appId = game.appid != null ? Number(game.appid) : null
    records.push({
      category: 'games',
      title: title.slice(0, 500),
      label: appId != null && recentAppIds.has(appId) ? 'playing_now' : 'completed',
      score: 0,
      liked: false,
      season: null,
      episode: null,
    })
  }
  return records
}

/**
 * Fetch and normalize a user's Steam library.
 *
 * @param {string} profile - URL, SteamID64 or vanity name
 * @param {Object} [options]
 * @param {string} [options.apiKey]
 * @param {Function} [options.fetchImpl]
 * @returns {Promise<{ records: Object[], warnings: string[] }>}
 */
export async function fetchSteamLibrary(profile, options = {}) {
  const apiKey = options.apiKey ?? process.env.STEAM_API_KEY
  if (!apiKey) {
    throw createImportError(
      503,
      'STEAM_NOT_CONFIGURED',
      'Steam import is not configured on this server (STEAM_API_KEY is missing)',
    )
  }

  const requestOptions = {
    ...options,
    apiKey 
  }
  const steamId = await resolveSteamId(profile, requestOptions)

  const ownedData = await steamRequest('/IPlayerService/GetOwnedGames/v1/', {
    steamid: steamId,
    include_appinfo: 1,
    include_played_free_games: 1,
    format: 'json',
  }, requestOptions)

  const ownedResponse = ownedData?.response
  if (
    !ownedResponse ||
    typeof ownedResponse !== 'object' ||
    !Object.prototype.hasOwnProperty.call(ownedResponse, 'game_count')
  ) {
    throw createImportError(
      422,
      'STEAM_LIBRARY_HIDDEN',
      'Steam profile or game details are private. Make the profile and Game details public and try again.',
    )
  }

  const gameCount = Number(ownedResponse.game_count)
  if (!Number.isFinite(gameCount) || gameCount <= 0) {
    return {
      records: [],
      warnings: [] 
    }
  }

  const ownedGames = Array.isArray(ownedResponse.games) ? ownedResponse.games : []
  if (ownedGames.length === 0) {
    throw createImportError(
      422,
      'STEAM_LIBRARY_HIDDEN',
      'Steam game details are private. Set Game details to Public and try again.',
    )
  }

  const warnings = []
  let recentGames = []
  try {
    const recentData = await steamRequest('/IPlayerService/GetRecentlyPlayedGames/v1/', {
      steamid: steamId,
      format: 'json',
    }, requestOptions)
    if (Array.isArray(recentData?.response?.games)) {
      recentGames = recentData.response.games
    }
  } catch {
    warnings.push(STEAM_RECENT_PLAYED_WARNING)
  }

  return {
    records: normalizeSteamGames(ownedGames, recentGames),
    warnings,
  }
}
