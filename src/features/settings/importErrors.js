export const IMPORT_ERROR_KEYS = {
  STEAM_NOT_CONFIGURED: 'settings.external.errors.STEAM_NOT_CONFIGURED',
  STEAM_PROFILE_INVALID: 'settings.external.errors.STEAM_PROFILE_INVALID',
  STEAM_LIBRARY_HIDDEN: 'settings.external.errors.STEAM_LIBRARY_HIDDEN',
  STEAM_RATE_LIMITED: 'settings.external.errors.STEAM_RATE_LIMITED',
  STEAM_UPSTREAM_ERROR: 'settings.external.errors.STEAM_UPSTREAM_ERROR',
  LETTERBOXD_FILE_TOO_LARGE: 'settings.external.errors.LETTERBOXD_FILE_TOO_LARGE',
  LETTERBOXD_INVALID_ZIP: 'settings.external.errors.LETTERBOXD_INVALID_ZIP',
  LETTERBOXD_MISSING_WATCHED: 'settings.external.errors.LETTERBOXD_MISSING_WATCHED',
  LETTERBOXD_EMPTY: 'settings.external.errors.LETTERBOXD_EMPTY',
  SPOTIFY_FILE_TOO_LARGE: 'settings.external.errors.SPOTIFY_FILE_TOO_LARGE',
  SPOTIFY_INVALID_ZIP: 'settings.external.errors.SPOTIFY_INVALID_ZIP',
  SPOTIFY_MISSING_LIBRARY: 'settings.external.errors.SPOTIFY_MISSING_LIBRARY',
  SPOTIFY_INVALID_LIBRARY: 'settings.external.errors.SPOTIFY_INVALID_LIBRARY',
  SPOTIFY_EMPTY: 'settings.external.errors.SPOTIFY_EMPTY',
  APPLE_MUSIC_FILE_TOO_LARGE: 'settings.external.errors.APPLE_MUSIC_FILE_TOO_LARGE',
  APPLE_MUSIC_INVALID_XML: 'settings.external.errors.APPLE_MUSIC_INVALID_XML',
  APPLE_MUSIC_INVALID_LIBRARY: 'settings.external.errors.APPLE_MUSIC_INVALID_LIBRARY',
  APPLE_MUSIC_EMPTY: 'settings.external.errors.APPLE_MUSIC_EMPTY',
  GOODREADS_FILE_TOO_LARGE: 'settings.external.errors.GOODREADS_FILE_TOO_LARGE',
  GOODREADS_INVALID_FILE: 'settings.external.errors.GOODREADS_INVALID_FILE',
  GOODREADS_EMPTY: 'settings.external.errors.GOODREADS_EMPTY',
  STORYGRAPH_FILE_TOO_LARGE: 'settings.external.errors.STORYGRAPH_FILE_TOO_LARGE',
  STORYGRAPH_INVALID_FILE: 'settings.external.errors.STORYGRAPH_INVALID_FILE',
  STORYGRAPH_EMPTY: 'settings.external.errors.STORYGRAPH_EMPTY',
  MAL_FILE_TOO_LARGE: 'settings.external.errors.MAL_FILE_TOO_LARGE',
  MAL_INVALID_FILE: 'settings.external.errors.MAL_INVALID_FILE',
  MAL_EMPTY: 'settings.external.errors.MAL_EMPTY',
  IMDB_FILE_TOO_LARGE: 'settings.external.errors.IMDB_FILE_TOO_LARGE',
  IMDB_INVALID_FILE: 'settings.external.errors.IMDB_INVALID_FILE',
  IMDB_EMPTY: 'settings.external.errors.IMDB_EMPTY',
  SHIKIMORI_FILE_TOO_LARGE: 'settings.external.errors.SHIKIMORI_FILE_TOO_LARGE',
  SHIKIMORI_INVALID_FILE: 'settings.external.errors.SHIKIMORI_INVALID_FILE',
  SHIKIMORI_EMPTY: 'settings.external.errors.SHIKIMORI_EMPTY',
  HLTB_FILE_TOO_LARGE: 'settings.external.errors.HLTB_FILE_TOO_LARGE',
  HLTB_INVALID_FILE: 'settings.external.errors.HLTB_INVALID_FILE',
  HLTB_EMPTY: 'settings.external.errors.HLTB_EMPTY',
  MVGL_FILE_TOO_LARGE: 'settings.external.errors.MVGL_FILE_TOO_LARGE',
  MVGL_INVALID_FILE: 'settings.external.errors.MVGL_INVALID_FILE',
  MVGL_EMPTY: 'settings.external.errors.MVGL_EMPTY',
  MYSHOWS_PROFILE_INVALID: 'settings.external.errors.MYSHOWS_PROFILE_INVALID',
  MYSHOWS_PROFILE_NOT_FOUND: 'settings.external.errors.MYSHOWS_PROFILE_NOT_FOUND',
  MYSHOWS_PROFILE_HIDDEN: 'settings.external.errors.MYSHOWS_PROFILE_HIDDEN',
  MYSHOWS_RATE_LIMITED: 'settings.external.errors.MYSHOWS_RATE_LIMITED',
  MYSHOWS_UPSTREAM_ERROR: 'settings.external.errors.MYSHOWS_UPSTREAM_ERROR',
  RATE_LIMITED: 'settings.external.errors.RATE_LIMITED',
  VALIDATION_ERROR: 'settings.external.errors.VALIDATION_ERROR',
  UNKNOWN: 'settings.external.errors.UNKNOWN',
}

export function importErrorMessage(t, te, error) {
  const key = IMPORT_ERROR_KEYS[error?.code] || IMPORT_ERROR_KEYS.UNKNOWN
  if (te(key)) return t(key)
  return error?.message || t(IMPORT_ERROR_KEYS.UNKNOWN)
}

export function importWarningMessage(t, te, warning) {
  const key = `settings.external.warnings.${warning}`
  return te(key) ? t(key) : null
}
