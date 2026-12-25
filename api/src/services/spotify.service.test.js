import {
  describe, test
} from 'node:test'
import assert from 'node:assert'
import {
  zipSync, strToU8
} from 'fflate'
import {
  parseSpotifyZip, SPOTIFY_TRUNCATED_WARNING
} from './spotify.service.js'

function makeZip(files) {
  const entries = {}
  for (const [name, content] of Object.entries(files)) {
    entries[name] = typeof content === 'string' ? strToU8(content) : content
  }
  return zipSync(entries)
}

function library(tracks) {
  return JSON.stringify({
    tracks,
    albums: [{
      artist: 'Various Artists',
      album: 'Saved Album'
    }],
    artists: [{name: 'Followed Artist'}],
    playlists: [{name: 'Playlist'}],
  })
}

describe('parseSpotifyZip', () => {
  test('imports saved tracks from a nested YourLibrary.json', () => {
    const zip = makeZip({
      'Spotify Account Data/YourLibrary.json': library([
        {
          artist: 'Daft Punk',
          album: 'Discovery',
          track: 'One More Time'
        },
        {
          artist: '  Radiohead ',
          album: 'In Rainbows',
          track: '  Weird   Fishes  '
        },
      ]),
      'Spotify Account Data/StreamingHistory_music_0.json': '[]',
    })

    const {
      records, warnings
    } = parseSpotifyZip(zip)
    assert.deepStrictEqual(warnings, [])
    assert.deepStrictEqual(records, [
      {
        category: 'music',
        title: 'One More Time - Daft Punk',
        label: 'on_repeat',
        score: 0,
        liked: true,
        season: null,
        episode: null,
      },
      {
        category: 'music',
        title: 'Weird Fishes - Radiohead',
        label: 'on_repeat',
        score: 0,
        liked: true,
        season: null,
        episode: null,
      },
    ])
  })

  test('matches YourLibrary.json case-insensitively, strips BOM and skips unusable tracks', () => {
    const zip = makeZip({
      'SPOTIFY/YOURLIBRARY.JSON': '\uFEFF' + library([
        {
          artist: '',
          track: 'Solo Track'
        },
        {
          artist: 'No Track',
          track: '   '
        },
        null,
        {
          artist: 'Artist',
          track: 'Song',
          album: 'Album'
        },
      ]),
    })

    const { records } = parseSpotifyZip(zip)
    assert.deepStrictEqual(records.map(record => record.title), [
      'Solo Track',
      'Song - Artist',
    ])
  })

  test('prefers the shallowest YourLibrary.json when the archive has several copies', () => {
    const zip = makeZip({
      'backup/old/YourLibrary.json': library([{
        artist: 'Old',
        track: 'Track'
      }]),
      'YourLibrary.json': library([{
        artist: 'Current',
        track: 'Track'
      }]),
    })

    const { records } = parseSpotifyZip(zip)
    assert.strictEqual(records.length, 1)
    assert.strictEqual(records[0].title, 'Track - Current')
  })

  test('truncates libraries above the import limit with a warning', () => {
    const tracks = Array.from({length: 10001}, (_, index) => ({
      artist: 'Artist',
      track: `Track ${index}`
    }))
    const zip = makeZip({'YourLibrary.json': library(tracks),})

    const {
      records, warnings
    } = parseSpotifyZip(zip)
    assert.strictEqual(records.length, 10000)
    assert.deepStrictEqual(warnings, [SPOTIFY_TRUNCATED_WARNING])
    assert.strictEqual(records[0].title, 'Track 0 - Artist')
    assert.strictEqual(records[9999].title, 'Track 9999 - Artist')
  })

  test('throws SPOTIFY_MISSING_LIBRARY when YourLibrary.json is absent', () => {
    const zip = makeZip({'Spotify Account Data/StreamingHistory_music_0.json': '[]',})
    assert.throws(
      () => parseSpotifyZip(zip),
      error => error.statusCode === 422 && error.code === 'SPOTIFY_MISSING_LIBRARY',
    )
  })

  test('throws SPOTIFY_EMPTY when there are no saved tracks', () => {
    const zip = makeZip({'YourLibrary.json': library([]),})
    assert.throws(
      () => parseSpotifyZip(zip),
      error => error.statusCode === 422 && error.code === 'SPOTIFY_EMPTY',
    )
  })

  test('throws SPOTIFY_INVALID_LIBRARY for malformed JSON or wrong shape', () => {
    for (const content of [
      'not json',
      '[]',
      '{"tracks":"nope"}',
    ]) {
      const zip = makeZip({ 'YourLibrary.json': content })
      assert.throws(
        () => parseSpotifyZip(zip),
        error => error.statusCode === 400 && error.code === 'SPOTIFY_INVALID_LIBRARY',
        content,
      )
    }
  })

  test('throws SPOTIFY_INVALID_ZIP for broken archives and non-zip bytes', () => {
    assert.throws(
      () => parseSpotifyZip(strToU8('not a zip file')),
      error => error.statusCode === 400 && error.code === 'SPOTIFY_INVALID_ZIP',
    )
  })

  test('throws SPOTIFY_FILE_TOO_LARGE for files above the size limit', () => {
    const huge = new Uint8Array(10 * 1024 * 1024 + 1)
    assert.throws(
      () => parseSpotifyZip(huge),
      error => error.statusCode === 413 && error.code === 'SPOTIFY_FILE_TOO_LARGE',
    )
  })
})
