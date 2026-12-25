import {
  describe, test
} from 'node:test'
import assert from 'node:assert'
import {
  fetchMyShowsLibrary,
  MYSHOWS_MOVIES_UNAVAILABLE_WARNING,
  normalizeMyShowsMovies,
  normalizeMyShowsShows,
  parseMyShowsProfileInput,
} from './myshows.service.js'

function jsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return data
    },
  }
}

function rpcResponse(result) {
  return jsonResponse([{
    jsonrpc: '2.0',
    id: 1,
    result,
  }])
}

function rpcError(code, message) {
  return jsonResponse([{
    jsonrpc: '2.0',
    id: 1,
    error: {
      code,
      message 
    },
  }])
}

const noWait = {
  retries: 0,
  sleep: async () => {},
}

describe('parseMyShowsProfileInput', () => {
  test('accepts logins and MyShows profile URLs', () => {
    assert.strictEqual(parseMyShowsProfileInput('  demo239  '), 'demo239')
    assert.strictEqual(parseMyShowsProfileInput('https://myshows.me/demo239/'), 'demo239')
    assert.strictEqual(parseMyShowsProfileInput('https://www.myshows.me/Some_User-1'), 'Some_User-1')
    assert.strictEqual(parseMyShowsProfileInput('myshows.me/demo239'), 'demo239')
  })

  test('rejects invalid input', () => {
    const invalid = [
      '',
      '   ',
      'not a login!',
      'https://example.com/demo239',
      'https://myshows.me/',
      'https://myshows.me/profile/demo239',
      'https://myshows.me/demo239/extra',
      null,
    ]
    for (const input of invalid) {
      assert.throws(
        () => parseMyShowsProfileInput(input),
        error => error.statusCode === 400 && error.code === 'MYSHOWS_PROFILE_INVALID',
        `expected invalid input for ${String(input)}`,
      )
    }
  })
})

describe('normalizeMyShowsShows', () => {
  test('maps watch statuses, half-point ratings and title years', () => {
    const records = normalizeMyShowsShows([
      {
        show: {
          title: 'Westworld',
          titleOriginal: 'Westworld',
          year: 2016 
        },
        watchStatus: 'watching',
        rating: 4.5,
      },
      {
        show: {
          title: 'Dexter',
          year: 2006 
        },
        watchStatus: 'later',
        rating: 0,
      },
      {
        show: {
          title: 'Lost',
          year: 2004 
        },
        watchStatus: 'finished',
        rating: 2.5,
      },
      {
        show: {
          title: 'Naruto',
          year: 2002 
        },
        watchStatus: 'cancelled',
        rating: 3.5,
      },
      {
        show: {
          title: 'Unknown Status',
          year: 2020 
        },
        watchStatus: 'something else',
        rating: 5,
      },
      {
        show: {
          title: '  ',
          titleOriginal: '  Fallback   Title ',
          year: 0 
        },
        watchStatus: 'watching',
        rating: 4,
      },
      {
        show: null,
        watchStatus: 'watching',
      },
    ])

    assert.deepStrictEqual(records, [
      {
        category: 'tvshows',
        title: 'Westworld (2016)',
        label: 'watching_now',
        score: 4.5,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'tvshows',
        title: 'Dexter (2006)',
        label: 'plan_to_watch',
        score: 0,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'tvshows',
        title: 'Lost (2004)',
        label: 'watched_all',
        score: 2.5,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'tvshows',
        title: 'Naruto (2002)',
        label: 'dropped',
        score: 3.5,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'tvshows',
        title: 'Fallback Title',
        label: 'watching_now',
        score: 4,
        liked: false,
        season: null,
        episode: null,
      },
    ])
  })
})

describe('normalizeMyShowsMovies', () => {
  test('maps watched and unwatched movie lists into films', () => {
    const watched = normalizeMyShowsMovies([
      {
        title: 'The Matrix',
        year: 1999,
        userMovie: {
          rating: 4.5,
          isFavorite: true 
        },
      },
      {
        title: '',
        titleOriginal: 'Fallback Movie',
        year: '2020',
        userMovie: null,
      },
    ], true)
    const unwatched = normalizeMyShowsMovies([
      {
        title: 'Dune',
        year: 2021,
        userMovie: {
          rating: null,
          isFavorite: false 
        },
      },
    ], false)

    assert.deepStrictEqual(watched, [
      {
        category: 'films',
        title: 'The Matrix (1999)',
        label: 'watched',
        score: 4.5,
        liked: true,
        season: null,
        episode: null,
      },
      {
        category: 'films',
        title: 'Fallback Movie (2020)',
        label: 'watched',
        score: 0,
        liked: false,
        season: null,
        episode: null,
      },
    ])
    assert.deepStrictEqual(unwatched, [
      {
        category: 'films',
        title: 'Dune (2021)',
        label: 'plan_to_watch',
        score: 0,
        liked: false,
        season: null,
        episode: null,
      },
    ])
  })
})

describe('fetchMyShowsLibrary', () => {
  test('fetches shows and paginated movie lists from the public profile', async () => {
    const calls = []
    const fetchImpl = async (url, options) => {
      assert.strictEqual(url, 'https://myshows.me/v3/rpc/')
      assert.strictEqual(options.headers['Accept-Language'], 'en')
      const [request] = JSON.parse(options.body)
      calls.push({
        method: request.method,
        params: request.params,
      })

      if (request.method === 'profile.Shows') {
        return rpcResponse([
          {
            show: {
              title: 'Westworld',
              titleOriginal: 'Westworld',
              year: 2016 
            },
            watchStatus: 'watching',
            rating: 4.5,
          },
        ])
      }
      if (request.method === 'profile.WatchedMovies') {
        if (request.params.page === 0) {
          return rpcResponse([{
            id: 1,
            title: 'The Matrix',
            year: 1999,
          }])
        }
        if (request.params.page === 1) {
          return rpcResponse([{
            id: 2,
            title: 'Avatar',
            year: 2009,
          }])
        }
        return rpcResponse([])
      }
      if (request.method === 'profile.UnwatchedMovies') {
        if (request.params.page === 0) {
          return rpcResponse([{
            id: 3,
            title: 'Dune',
            year: 2021,
          }])
        }
        return rpcResponse([])
      }
      throw new Error(`unexpected method ${request.method}`)
    }

    const {
      records, warnings
    } = await fetchMyShowsLibrary('https://myshows.me/demo239', {
      fetchImpl,
      ...noWait,
    })

    assert.deepStrictEqual(warnings, [])
    assert.deepStrictEqual(records, [
      {
        category: 'tvshows',
        title: 'Westworld (2016)',
        label: 'watching_now',
        score: 4.5,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'films',
        title: 'The Matrix (1999)',
        label: 'watched',
        score: 0,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'films',
        title: 'Avatar (2009)',
        label: 'watched',
        score: 0,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'films',
        title: 'Dune (2021)',
        label: 'plan_to_watch',
        score: 0,
        liked: false,
        season: null,
        episode: null,
      },
    ])
    assert.deepStrictEqual(
      calls.map(call => `${call.method}:${call.params.page ?? ''}`),
      [
        'profile.Shows:',
        'profile.WatchedMovies:0',
        'profile.WatchedMovies:1',
        'profile.WatchedMovies:2',
        'profile.UnwatchedMovies:0',
        'profile.UnwatchedMovies:1',
      ],
    )
  })

  test('rejects with MYSHOWS_PROFILE_INVALID before calling the API', async () => {
    let called = false
    await assert.rejects(
      () => fetchMyShowsLibrary('bad login!', {
        fetchImpl: async () => {
          called = true
        },
        ...noWait,
      }),
      error => error.statusCode === 400 && error.code === 'MYSHOWS_PROFILE_INVALID',
    )
    assert.strictEqual(called, false)
  })

  test('maps not found and hidden profiles to import errors', async () => {
    await assert.rejects(
      () => fetchMyShowsLibrary('missing-user', {
        fetchImpl: async () => rpcError(404, 'User was not found'),
        ...noWait,
      }),
      error => error.statusCode === 404 && error.code === 'MYSHOWS_PROFILE_NOT_FOUND',
    )

    await assert.rejects(
      () => fetchMyShowsLibrary('private-user', {
        fetchImpl: async () => rpcError(403, 'User profile is hidden'),
        ...noWait,
      }),
      error => error.statusCode === 422 && error.code === 'MYSHOWS_PROFILE_HIDDEN',
    )
  })

  test('maps HTTP 429 and network failures to upstream errors', async () => {
    await assert.rejects(
      () => fetchMyShowsLibrary('demo239', {
        fetchImpl: async () => jsonResponse({}, 429),
        ...noWait,
      }),
      error => error.statusCode === 503 && error.code === 'MYSHOWS_RATE_LIMITED',
    )

    await assert.rejects(
      () => fetchMyShowsLibrary('demo239', {
        fetchImpl: async () => {
          throw new Error('network down')
        },
        ...noWait,
      }),
      error => error.statusCode === 502 && error.code === 'MYSHOWS_UPSTREAM_ERROR',
    )
  })

  test('keeps shows when movie lists are unavailable', async () => {
    const fetchImpl = async (url, options) => {
      const [request] = JSON.parse(options.body)
      if (request.method === 'profile.Shows') {
        return rpcResponse([
          {
            show: {
              title: 'Lost',
              year: 2004 
            },
            watchStatus: 'finished',
            rating: 5,
          },
        ])
      }
      throw new Error('movie endpoint failed')
    }

    const {
      records, warnings
    } = await fetchMyShowsLibrary('demo239', {
      fetchImpl,
      ...noWait,
    })

    assert.strictEqual(records.length, 1)
    assert.strictEqual(records[0].title, 'Lost (2004)')
    assert.deepStrictEqual(warnings, [MYSHOWS_MOVIES_UNAVAILABLE_WARNING])
  })
})
