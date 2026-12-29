/**
 * Stable API error codes and their English fallback messages.
 *
 * The response contract is `{ error: CODE, message: fallback }`. UIs localize
 * by the `error` code; `message` is only for non-UI clients and logs.
 */
export const ERROR_MESSAGES = Object.freeze({
  REQUEST_ERROR: 'The request could not be completed. Please try again.',
  VALIDATION_ERROR: 'Some fields are invalid. Please check the form and try again.',
  INTERNAL_ERROR: 'Something went wrong. Please try again later.',
  NOT_FOUND: 'Not found.',
  UNAUTHORIZED: 'Your session has expired. Please log in again.',
  RATE_LIMITED: 'Too many requests. Please wait and try again.',
  EMAIL_TAKEN: 'An account with this email already exists.',
  INVALID_CREDENTIALS: 'Invalid email or password.',
  INVALID_REFRESH_TOKEN: 'Your session has expired. Please log in again.',
  CAPTCHA_NOT_CONFIGURED: 'Verification is not configured on this server.',
  CAPTCHA_REQUIRED: 'Please complete the verification.',
  CAPTCHA_INVALID: 'Verification failed or has expired. Please try again.',
  REGISTRATION_REJECTED: 'Registration was rejected. Please try again.',
  OAUTH_NOT_CONFIGURED: 'Google sign-in is not configured.',
  OAUTH_CANCELLED: 'Google sign-in was cancelled.',
  OAUTH_FAILED: 'Google sign-in failed. Please try again.',
  INVALID_OAUTH_STATE: 'The sign-in request has expired. Please try again.',
  OAUTH_EXCHANGE_FAILED: 'Could not complete Google sign-in. Please try again.',
  OAUTH_INVALID_TOKEN: 'Google returned an invalid sign-in token. Please try again.',
  OAUTH_EMAIL_UNVERIFIED: 'Your Google account has no verified email address.',
  OAUTH_ACCOUNT_CONFLICT: 'This email is already linked to another Google account.',
  INVALID_OAUTH_CODE: 'The sign-in code is invalid or expired. Please try again.',
  HANDLE_RESERVED: 'This handle is reserved.',
  HANDLE_TAKEN: 'This handle is already taken.',
  PROFILE_PRIVATE: 'This profile is private.',
  LIST_EMPTY: 'Add at least one item before publishing this list.',
  CONSENT_NOT_FOUND: 'This authorization request was not found.',
  CONSENT_EXPIRED: 'This authorization request has expired or was already handled.',
  CONSENT_ALREADY_PROCESSED: 'This authorization request has already been handled.',
  MISSING_REQUEST: 'The authorization request is missing or invalid.',
  FORBIDDEN_ORIGIN: 'This origin is not allowed.',
  STEAM_NOT_CONFIGURED: 'Steam import is not configured on this server. Ask the administrator to set STEAM_API_KEY.',
  STEAM_PROFILE_INVALID: 'This Steam profile link, SteamID64 or vanity name could not be found.',
  STEAM_LIBRARY_HIDDEN: 'Your Steam profile or Game details are private. Make them public in Steam privacy settings and try again.',
  STEAM_RATE_LIMITED: 'Steam is rate-limiting requests right now. Please try again in a few minutes.',
  STEAM_UPSTREAM_ERROR: 'Steam could not be reached. Please try again later.',
  LETTERBOXD_FILE_TOO_LARGE: 'The ZIP file is too large (maximum 10 MB).',
  LETTERBOXD_INVALID_ZIP: 'This file is not a valid Letterboxd ZIP export.',
  LETTERBOXD_MISSING_WATCHED: 'The archive does not contain watched.csv. Download a fresh export from Letterboxd and try again.',
  LETTERBOXD_EMPTY: 'The Letterboxd export contains no films to import.',
  SPOTIFY_FILE_TOO_LARGE: 'The Spotify ZIP file is too large (maximum 10 MB).',
  SPOTIFY_INVALID_ZIP: 'This file is not a valid Spotify account data ZIP export.',
  SPOTIFY_MISSING_LIBRARY: 'The archive does not contain YourLibrary.json. Download Account data from Spotify and try again.',
  SPOTIFY_INVALID_LIBRARY: 'YourLibrary.json in the archive is damaged or has an unknown format.',
  SPOTIFY_EMPTY: 'The Spotify export contains no saved tracks to import.',
  APPLE_MUSIC_FILE_TOO_LARGE: 'The Apple Music export file is too large (maximum 10 MB).',
  APPLE_MUSIC_INVALID_XML: 'This file is not a valid Apple Music Library XML export.',
  APPLE_MUSIC_INVALID_LIBRARY: 'The XML file is not an Apple Music or iTunes Library plist with a Tracks section.',
  APPLE_MUSIC_EMPTY: 'The Apple Music export contains no tracks to import.',
  GOODREADS_FILE_TOO_LARGE: 'The Goodreads export file is too large (maximum 10 MB).',
  GOODREADS_INVALID_FILE: 'This file is not a valid Goodreads library CSV export.',
  GOODREADS_EMPTY: 'The Goodreads export contains no books to import.',
  STORYGRAPH_FILE_TOO_LARGE: 'The StoryGraph export file is too large (maximum 10 MB).',
  STORYGRAPH_INVALID_FILE: 'This file is not a valid StoryGraph library CSV export.',
  STORYGRAPH_EMPTY: 'The StoryGraph export contains no books to import.',
  MAL_FILE_TOO_LARGE: 'The MyAnimeList export file is too large (maximum 10 MB).',
  MAL_INVALID_FILE: 'This file is not a valid MyAnimeList XML export.',
  MAL_EMPTY: 'The MyAnimeList export contains no anime or manga to import.',
  IMDB_FILE_TOO_LARGE: 'The IMDb export file is too large (maximum 10 MB).',
  IMDB_INVALID_FILE: 'This file is not a valid IMDb ratings or watchlist CSV export.',
  IMDB_EMPTY: 'The IMDb export contains no films or TV series to import.',
  SHIKIMORI_FILE_TOO_LARGE: 'Shikimori export file is too large (max 10 MB).',
  SHIKIMORI_INVALID_FILE: 'This file is not a valid Shikimori JSON or XML export.',
  SHIKIMORI_EMPTY: 'The Shikimori export contains no anime or manga to import.',
  HLTB_FILE_TOO_LARGE: 'HowLongToBeat export file is too large (max 10 MB).',
  HLTB_INVALID_FILE: 'This file is not a valid HowLongToBeat CSV export.',
  HLTB_EMPTY: 'The HowLongToBeat export contains no games to import.',
  MVGL_FILE_TOO_LARGE: 'MyVideoGameList export file is too large (max 10 MB).',
  MVGL_INVALID_FILE: 'This file is not a valid MyVideoGameList CSV or JSON export.',
  MVGL_EMPTY: 'The MyVideoGameList export contains no games to import.',
  MYSHOWS_PROFILE_INVALID: 'This MyShows profile link or login is invalid.',
  MYSHOWS_PROFILE_NOT_FOUND: 'MyShows user was not found. Check the login or link and try again.',
  MYSHOWS_PROFILE_HIDDEN: 'This MyShows profile is private. Make it public and try again.',
  MYSHOWS_RATE_LIMITED: 'MyShows is rate-limiting requests right now. Please try again in a few minutes.',
  MYSHOWS_UPSTREAM_ERROR: 'MyShows could not be reached. Please try again later.',
  UNKNOWN: 'Something went wrong. Please try again.',
})

export const ERROR_CODES = Object.freeze(
  Object.fromEntries(Object.keys(ERROR_MESSAGES).map(code => [code, code])),
)

export function getErrorMessage(code, fallback = ERROR_MESSAGES.REQUEST_ERROR) {
  return ERROR_MESSAGES[code] ?? fallback
}

export function createAppError(statusCode, code, message, options = {}) {
  const error = new Error(message ?? getErrorMessage(code))
  error.statusCode = statusCode
  error.code = code
  if (options.expose) error.expose = true
  return error
}
