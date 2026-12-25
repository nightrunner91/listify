import {
  describe, test 
} from 'node:test'
import assert from 'node:assert'
import {
  zipSync, strToU8 
} from 'fflate'
import { parseLetterboxdZip } from './letterboxd.service.js'

function makeZip(files) {
  const entries = {}
  for (const [name, content] of Object.entries(files)) {
    entries[name] = typeof content === 'string' ? strToU8(content) : content
  }
  return zipSync(entries)
}

function csv(header, rows) {
  return [header.join(','), ...rows.map(row => row.join(','))].join('\n') + '\n'
}

describe('parseLetterboxdZip', () => {
  test('merges watched, ratings, likes and watchlist from nested files', () => {
    const zip = makeZip({
      'letterboxd-user/watched.csv': csv(
        ['Date', 'Name', 'Year', 'Letterboxd URI'],
        [
          ['2024-01-01', 'Dune', '2021', 'https://boxd.it/aaa'],
          ['2024-01-02', 'Heat', '', 'https://boxd.it/bbb'],
        ],
      ),
      'letterboxd-user/ratings.csv': csv(
        ['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating'],
        [
          ['2024-01-01', 'Dune', '2021', 'https://boxd.it/aaa', '4.5'],
          ['2024-01-03', 'Arrival', '2016', 'https://boxd.it/ccc', '3.5'],
          ['2024-01-04', 'Bad Rating', '2000', 'https://boxd.it/bad', '9'],
        ],
      ),
      'letterboxd-user/likes/films.csv': csv(
        ['Date', 'Name', 'Year', 'Letterboxd URI'],
        [
          ['2024-01-01', 'Dune', '2021', 'https://boxd.it/aaa'],
          ['2024-01-01', 'Unknown', '1999', 'https://boxd.it/unknown'],
        ],
      ),
      'letterboxd-user/watchlist.csv': csv(
        ['Date', 'Name', 'Year', 'Letterboxd URI'],
        [
          ['2024-01-05', 'Dune', '2021', 'https://boxd.it/aaa'],
          ['2024-01-05', 'Blade Runner 2049', '2017', 'https://boxd.it/ddd'],
          ['2024-01-05', 'Blade Runner 2049', '2017', 'https://boxd.it/ddd'],
          ['2024-01-05', 'No Year Film', '', 'https://boxd.it/eee'],
        ],
      ),
      'letterboxd-user/diary.csv': csv(
        ['Date', 'Name', 'Year', 'Letterboxd URI'],
        [['2024-01-01', 'Ignored', '2020', 'https://boxd.it/ignored']],
      ),
    })

    const {
      records, warnings 
    } = parseLetterboxdZip(zip)
    assert.deepStrictEqual(warnings, [])
    assert.deepStrictEqual(records.map(r => ({
      title: r.title,
      label: r.label,
      score: r.score,
      liked: r.liked,
    })), [
      {
        title: 'Dune (2021)',
        label: 'watched',
        score: 4.5,
        liked: true 
      },
      {
        title: 'Heat',
        label: 'watched',
        score: 0,
        liked: false 
      },
      {
        title: 'Arrival (2016)',
        label: 'watched',
        score: 3.5,
        liked: false 
      },
      {
        title: 'Bad Rating (2000)',
        label: 'watched',
        score: 0,
        liked: false 
      },
      {
        title: 'Blade Runner 2049 (2017)',
        label: 'plan_to_watch',
        score: 0,
        liked: false 
      },
      {
        title: 'No Year Film',
        label: 'plan_to_watch',
        score: 0,
        liked: false 
      },
    ])
    assert.ok(records.every(r => r.category === 'films'))
  })

  test('joins files by normalized Name + Year when URI is missing', () => {
    const zip = makeZip({
      'watched.csv': csv(
        ['Name', 'Year', 'Letterboxd URI'],
        [['  The   Matrix ', '1999', '']],
      ),
      'ratings.csv': csv(
        ['Name', 'Year', 'Letterboxd URI', 'Rating'],
        [['The Matrix', '1999', '', '5']],
      ),
      'likes/films.csv': csv(
        ['Name', 'Year', 'Letterboxd URI'],
        [['the matrix', '1999', '']],
      ),
    })

    const { records } = parseLetterboxdZip(zip)
    assert.strictEqual(records.length, 1)
    assert.strictEqual(records[0].title, 'The Matrix (1999)')
    assert.strictEqual(records[0].label, 'watched')
    assert.strictEqual(records[0].score, 5)
    assert.strictEqual(records[0].liked, true)
  })

  test('reads headers case-insensitively, strips BOM and tolerates any header order', () => {
    const zip = makeZip({'EXPORT/WATCHED.CSV': '\uFEFFLetterboxd URI,Year,Name\r\nhttps://boxd.it/x,2001,Spirited Away\r\n',})
    const { records } = parseLetterboxdZip(zip)
    assert.strictEqual(records.length, 1)
    assert.strictEqual(records[0].title, 'Spirited Away (2001)')
  })

  test('ignores rows without a Name and non-numeric years', () => {
    const zip = makeZip({
      'watched.csv': csv(
        ['Date', 'Name', 'Year', 'Letterboxd URI'],
        [
          ['2024-01-01', '', '2020', 'https://boxd.it/empty'],
          ['2024-01-01', 'Some Film', 'unknown', 'https://boxd.it/y'],
        ],
      ),
    })
    const { records } = parseLetterboxdZip(zip)
    assert.strictEqual(records.length, 1)
    assert.strictEqual(records[0].title, 'Some Film')
  })

  test('throws LETTERBOXD_MISSING_WATCHED when watched.csv is absent', () => {
    const zip = makeZip({
      'ratings.csv': csv(
        ['Name', 'Year', 'Letterboxd URI', 'Rating'],
        [['Dune', '2021', '', '4']],
      ),
    })
    assert.throws(
      () => parseLetterboxdZip(zip),
      error => error.statusCode === 422 && error.code === 'LETTERBOXD_MISSING_WATCHED',
    )
  })

  test('throws LETTERBOXD_EMPTY when watched.csv has no usable rows', () => {
    const zip = makeZip({'watched.csv': csv(['Date', 'Name', 'Year', 'Letterboxd URI'], []),})
    assert.throws(
      () => parseLetterboxdZip(zip),
      error => error.statusCode === 422 && error.code === 'LETTERBOXD_EMPTY',
    )
  })

  test('throws LETTERBOXD_INVALID_ZIP for broken archives and non-zip bytes', () => {
    assert.throws(
      () => parseLetterboxdZip(strToU8('not a zip file')),
      error => error.statusCode === 400 && error.code === 'LETTERBOXD_INVALID_ZIP',
    )
  })

  test('throws LETTERBOXD_FILE_TOO_LARGE for files above the size limit', () => {
    const huge = new Uint8Array(10 * 1024 * 1024 + 1)
    assert.throws(
      () => parseLetterboxdZip(huge),
      error => error.statusCode === 413 && error.code === 'LETTERBOXD_FILE_TOO_LARGE',
    )
  })
})
