import {
  describe, test
} from 'node:test'
import assert from 'node:assert'
import {
  parseAppleMusicXml, APPLE_MUSIC_TRUNCATED_WARNING
} from './apple-music.service.js'

function plist(dictBody) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple Computer//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Major Version</key><integer>1</integer>
  <key>Tracks</key>
  <dict>
${dictBody}
  </dict>
</dict>
</plist>`
}

function trackXml(id, fields) {
  const entries = Object.entries(fields)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => {
      if (value === true) return `      <key>${key}</key><true/>`
      if (value === false) return `      <key>${key}</key><false/>`
      if (typeof value === 'number') return `      <key>${key}</key><integer>${value}</integer>`
      return `      <key>${key}</key><string>${value}</string>`
    })
    .join('\n')
  return `    <key>${id}</key>\n    <dict>\n${entries}\n    </dict>`
}

function library(tracks) {
  const body = tracks.map((fields, index) => trackXml(index + 1, fields)).join('\n')
  return plist(body)
}

describe('parseAppleMusicXml', () => {
  test('imports music tracks with ratings, liked flags and years', () => {
    const xml = `\uFEFF${library([
      {
        Name: '  One   More Time ',
        Artist: 'Daft Punk',
        Year: 2001,
        Rating: 100,
        Loved: true,
        Kind: 'Apple Music AAC audio file',
      },
      {
        Name: 'Weird Fishes',
        Artist: 'Radiohead',
        Rating: 60,
        Kind: 'MPEG audio file',
      },
      {
        Name: 'No Rating',
        'Album Artist': 'Various Artists',
        Year: 0,
      },
      {
        Name: 'Loved Without Rating',
        Artist: 'Artist',
        Rating: 0,
        Loved: true,
      },
    ])}`

    const {
      records, warnings
    } = parseAppleMusicXml(Buffer.from(xml, 'utf8'))
    assert.deepStrictEqual(warnings, [])
    assert.deepStrictEqual(records, [
      {
        category: 'music',
        title: 'One More Time - Daft Punk (2001)',
        label: 'on_repeat',
        score: 5,
        liked: true,
        season: null,
        episode: null,
      },
      {
        category: 'music',
        title: 'Weird Fishes - Radiohead',
        label: 'listened_all',
        score: 3,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'music',
        title: 'No Rating - Various Artists',
        label: 'listened_all',
        score: 0,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'music',
        title: 'Loved Without Rating - Artist',
        label: 'on_repeat',
        score: 0,
        liked: true,
        season: null,
        episode: null,
      },
    ])
  })

  test('converts Apple ratings to half-point scores and treats 4+ stars as On Repeat', () => {
    const scores = [
      [10, 0.5, 'listened_all'],
      [20, 1, 'listened_all'],
      [70, 3.5, 'listened_all'],
      [80, 4, 'on_repeat'],
      [90, 4.5, 'on_repeat'],
      [100, 5, 'on_repeat'],
      [0, 0, 'listened_all'],
    ]
    const xml = library(scores.map(([rating], index) => ({
      Name: `Track ${index}`,
      Artist: 'Artist',
      Rating: rating,
    })))

    const { records } = parseAppleMusicXml(Buffer.from(xml, 'utf8'))
    assert.deepStrictEqual(
      records.map(record => [record.score, record.label]),
      scores.map(([, score, label]) => [score, label]),
    )
  })

  test('skips non-music entries and tracks without a name', () => {
    const xml = library([
      {
        Name: 'Music Video',
        Artist: 'Artist',
        Kind: 'MPEG-4 video file',
        'Has Video': true,
      },
      {
        Name: 'Podcast Episode',
        Artist: 'Host',
        Podcast: true,
      },
      {
        Name: 'Some Book',
        Artist: 'Author',
        Kind: 'PDF',
      },
      {Artist: 'No Name',},
      {
        Name: 'Song &amp; Dance',
        Artist: 'Band',
        Kind: 'MPEG audio file',
      },
    ])

    const { records } = parseAppleMusicXml(Buffer.from(xml, 'utf8'))
    assert.deepStrictEqual(records.map(record => record.title), [
      'Song & Dance - Band',
    ])
  })

  test('rejects malformed XML and non-library XML files', () => {
    assert.throws(
      () => parseAppleMusicXml(Buffer.from('<plist><dict>', 'utf8')),
      error => error.statusCode === 400 && error.code === 'APPLE_MUSIC_INVALID_XML',
    )

    assert.throws(
      () => parseAppleMusicXml(Buffer.from('<root><item>1</item></root>', 'utf8')),
      error => error.statusCode === 400 && error.code === 'APPLE_MUSIC_INVALID_LIBRARY',
    )

    const withoutTracks = `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict><key>Major Version</key><integer>1</integer></dict></plist>`
    assert.throws(
      () => parseAppleMusicXml(Buffer.from(withoutTracks, 'utf8')),
      error => error.statusCode === 400 && error.code === 'APPLE_MUSIC_INVALID_LIBRARY',
    )

    assert.throws(
      () => parseAppleMusicXml(Buffer.from(plist(''), 'utf8')),
      error => error.statusCode === 422 && error.code === 'APPLE_MUSIC_EMPTY',
    )
  })

  test('rejects files above the size limit', () => {
    const large = Buffer.alloc(10 * 1024 * 1024 + 1, 0x20)
    assert.throws(
      () => parseAppleMusicXml(large),
      error => error.statusCode === 413 && error.code === 'APPLE_MUSIC_FILE_TOO_LARGE',
    )
  })

  test('truncates libraries above the import limit with a warning', () => {
    const tracks = Array.from({ length: 10001 }, (_, index) => ({
      Name: `Track ${index}`,
      Artist: 'Artist',
    }))
    const {
      records, warnings
    } = parseAppleMusicXml(Buffer.from(library(tracks), 'utf8'))
    assert.strictEqual(records.length, 10000)
    assert.deepStrictEqual(warnings, [APPLE_MUSIC_TRUNCATED_WARNING])
  })
})
