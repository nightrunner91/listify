import {
  describe, test 
} from 'node:test'
import assert from 'node:assert'
import {
  fetchSteamLibrary,
  normalizeSteamGames,
  parseSteamProfileInput,
  resolveSteamId,
  STEAM_RECENT_PLAYED_WARNING,
} from './steam.service.js'

function jsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return data
    },
  }
}

const noWait = {
  retries: 0,
  sleep: async () => {},
}

describe('parseSteamProfileInput', () => {
  test('accepts SteamID64', () => {
    assert.deepStrictEqual(
      parseSteamProfileInput('76561197960287930'),
      {
        type: 'steamid',
        steamid: '76561197960287930' 
      },
    )
  })

  test('accepts profile and vanity URLs', () => {
    assert.deepStrictEqual(
      parseSteamProfileInput('https://steamcommunity.com/profiles/76561197960287930/'),
      {
        type: 'steamid',
        steamid: '76561197960287930' 
      },
    )
    assert.deepStrictEqual(
      parseSteamProfileInput('steamcommunity.com/id/gaben/games/?tab=all'),
      {
        type: 'vanity',
        vanity: 'gaben' 
      },
    )
    assert.deepStrictEqual(
      parseSteamProfileInput('https://www.steamcommunity.com/id/Some_User-1'),
      {
        type: 'vanity',
        vanity: 'Some_User-1' 
      },
    )
  })

  test('accepts a bare vanity name', () => {
    assert.deepStrictEqual(parseSteamProfileInput('  gaben  '), {
      type: 'vanity',
      vanity: 'gaben' 
    })
  })

  test('rejects invalid input', () => {
    const invalid = [
      '',
      '   ',
      'not a vanity!',
      'https://example.com/id/gaben',
      'https://steamcommunity.com/profiles/123',
      'https://steamcommunity.com/id/',
      'https://steamcommunity.com/groups/test',
      null,
    ]
    for (const input of invalid) {
      assert.throws(
        () => parseSteamProfileInput(input),
        error => error.statusCode === 400 && error.code === 'STEAM_PROFILE_INVALID',
        `expected invalid input for ${String(input)}`,
      )
    }
  })
})

describe('resolveSteamId', () => {
  test('resolves vanity names via ResolveVanityURL', async () => {
    let requestedUrl
    const fetchImpl = async url => {
      requestedUrl = new URL(url)
      return jsonResponse({
        response: {
          success: 1,
          steamid: '76561197960287930' 
        },
      })
    }
    const steamid = await resolveSteamId('gaben', {
      apiKey: 'test-key',
      fetchImpl,
      ...noWait,
    })

    assert.strictEqual(steamid, '76561197960287930')
    assert.strictEqual(requestedUrl.hostname, 'api.steampowered.com')
    assert.strictEqual(requestedUrl.pathname, '/ISteamUser/ResolveVanityURL/v1/')
    assert.strictEqual(requestedUrl.searchParams.get('key'), 'test-key')
    assert.strictEqual(requestedUrl.searchParams.get('vanityurl'), 'gaben')
    assert.strictEqual(requestedUrl.searchParams.get('format'), 'json')
  })

  test('throws STEAM_PROFILE_INVALID when vanity is not found', async () => {
    const fetchImpl = async () => jsonResponse({
      response: {
        success: 42,
        message: 'No match' 
      } 
    })
    await assert.rejects(
      () => resolveSteamId('missing-user', {
        apiKey: 'k',
        fetchImpl,
        ...noWait 
      }),
      error => error.statusCode === 400 && error.code === 'STEAM_PROFILE_INVALID',
    )
  })
})

describe('normalizeSteamGames', () => {
  test('marks recently played games as playing_now and ignores non-owned recent games', () => {
    const records = normalizeSteamGames(
      [
        {
          appid: 1,
          name: ' Portal 2 ' 
        },
        {
          appid: 2,
          name: 'Half-Life 2' 
        },
        {
          appid: 3,
          name: '   ' 
        },
      ],
      [
        {
          appid: 1,
          name: 'Portal 2' 
        },
        {
          appid: 999,
          name: 'Family Library Game' 
        },
      ],
    )

    assert.deepStrictEqual(records, [
      {
        category: 'games',
        title: 'Portal 2',
        label: 'playing_now',
        score: 0,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'games',
        title: 'Half-Life 2',
        label: 'completed',
        score: 0,
        liked: false,
        season: null,
        episode: null,
      },
    ])
  })
})

describe('fetchSteamLibrary', () => {
  test('requires STEAM_API_KEY', async () => {
    const previous = process.env.STEAM_API_KEY
    delete process.env.STEAM_API_KEY
    try {
      await assert.rejects(
        () => fetchSteamLibrary('76561197960287930', { fetchImpl: async () => { throw new Error('no fetch') } }),
        error => error.statusCode === 503 && error.code === 'STEAM_NOT_CONFIGURED',
      )
    } finally {
      if (previous !== undefined) process.env.STEAM_API_KEY = previous
    }
  })

  test('fetches owned and recently played games and normalizes statuses', async () => {
    const urls = []
    const fetchImpl = async url => {
      urls.push(new URL(url))
      if (url.includes('GetOwnedGames')) {
        return jsonResponse({
          response: {
            game_count: 3,
            games: [
              {
                appid: 10,
                name: 'Portal 2' 
              },
              {
                appid: 20,
                name: 'Half-Life 2' 
              },
              {
                appid: 30,
                name: 'Team Fortress 2' 
              },
            ],
          },
        })
      }
      if (url.includes('GetRecentlyPlayedGames')) {
        return jsonResponse({
          response: {
            total_count: 2,
            games: [
              {
                appid: 20,
                name: 'Half-Life 2' 
              },
              {
                appid: 999,
                name: 'Not Owned' 
              },
            ],
          },
        })
      }
      throw new Error(`Unexpected URL: ${url}`)
    }

    const {
      records, warnings 
    } = await fetchSteamLibrary('76561197960287930', {
      apiKey: 'secret',
      fetchImpl,
      ...noWait,
    })

    assert.strictEqual(warnings.length, 0)
    assert.strictEqual(records.length, 3)
    assert.deepStrictEqual(records.map(r => [r.title, r.label]), [
      ['Portal 2', 'completed'],
      ['Half-Life 2', 'playing_now'],
      ['Team Fortress 2', 'completed'],
    ])
    assert.ok(urls.every(url => url.searchParams.get('key') === 'secret'))
    const ownedUrl = urls.find(url => url.pathname.includes('GetOwnedGames'))
    assert.strictEqual(ownedUrl.searchParams.get('include_appinfo'), '1')
    assert.strictEqual(ownedUrl.searchParams.get('include_played_free_games'), '1')
  })

  test('returns an empty result for game_count: 0', async () => {
    let calls = 0
    const fetchImpl = async () => {
      calls += 1
      return jsonResponse({ response: { game_count: 0 } })
    }
    const {
      records, warnings 
    } = await fetchSteamLibrary('76561197960287930', {
      apiKey: 'secret',
      fetchImpl,
      ...noWait,
    })
    assert.deepStrictEqual(records, [])
    assert.deepStrictEqual(warnings, [])
    assert.strictEqual(calls, 1)
  })

  test('detects a hidden library when response has no game_count', async () => {
    const fetchImpl = async () => jsonResponse({ response: {} })
    await assert.rejects(
      () => fetchSteamLibrary('76561197960287930', {
        apiKey: 'secret',
        fetchImpl,
        ...noWait 
      }),
      error => error.statusCode === 422 && error.code === 'STEAM_LIBRARY_HIDDEN',
    )
  })

  test('detects hidden game details when game_count is positive but games are absent', async () => {
    const fetchImpl = async () => jsonResponse({ response: { game_count: 5 } })
    await assert.rejects(
      () => fetchSteamLibrary('76561197960287930', {
        apiKey: 'secret',
        fetchImpl,
        ...noWait 
      }),
      error => error.statusCode === 422 && error.code === 'STEAM_LIBRARY_HIDDEN',
    )
  })

  test('adds a warning when recently played games fail', async () => {
    const fetchImpl = async url => {
      if (url.includes('GetOwnedGames')) {
        return jsonResponse({
          response: {
            game_count: 1,
            games: [{
              appid: 10,
              name: 'Portal 2' 
            }],
          },
        })
      }
      throw new Error('network down')
    }
    const {
      records, warnings 
    } = await fetchSteamLibrary('76561197960287930', {
      apiKey: 'secret',
      fetchImpl,
      ...noWait,
    })
    assert.deepStrictEqual(warnings, [STEAM_RECENT_PLAYED_WARNING])
    assert.strictEqual(records[0].label, 'completed')
  })

  test('maps 429 to STEAM_RATE_LIMITED and 5xx to STEAM_UPSTREAM_ERROR', async () => {
    await assert.rejects(
      () => fetchSteamLibrary('76561197960287930', {
        apiKey: 'secret',
        fetchImpl: async () => jsonResponse({}, 429),
        ...noWait,
      }),
      error => error.statusCode === 503 && error.code === 'STEAM_RATE_LIMITED',
    )

    await assert.rejects(
      () => fetchSteamLibrary('76561197960287930', {
        apiKey: 'secret',
        fetchImpl: async () => jsonResponse({}, 503),
        ...noWait,
      }),
      error => error.statusCode === 502 && error.code === 'STEAM_UPSTREAM_ERROR',
    )
  })

  test('retries transient failures before succeeding', async () => {
    let ownedCalls = 0
    const fetchImpl = async url => {
      if (url.includes('GetOwnedGames')) {
        ownedCalls += 1
        if (ownedCalls === 1) return jsonResponse({}, 500)
        return jsonResponse({
          response: {
            game_count: 1,
            games: [{
              appid: 1,
              name: 'Game' 
            }] 
          },
        })
      }
      return jsonResponse({ response: { games: [] } })
    }
    const { records } = await fetchSteamLibrary('76561197960287930', {
      apiKey: 'secret',
      fetchImpl,
      retries: 1,
      retryDelayMs: 0,
      sleep: async () => {},
    })
    assert.strictEqual(ownedCalls, 2)
    assert.strictEqual(records.length, 1)
  })
})
