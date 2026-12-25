import {
  describe, test
} from 'node:test'
import assert from 'node:assert'
import Papa from 'papaparse'
import { parseImdbExport } from './imdb.service.js'

const RATINGS_FIELDS = [
  'Const', 'Your Rating', 'Date Rated', 'Title', 'Original Title', 'URL',
  'Title Type', 'IMDb Rating', 'Runtime (mins)', 'Year', 'Genres', 'Num Votes',
  'Release Date', 'Directors',
]

const WATCHLIST_FIELDS = [
  'Position', 'Const', 'Created', 'Modified', 'Description', 'Title',
  'Original Title', 'URL', 'Title Type', 'IMDb Rating', 'Runtime (mins)', 'Year',
  'Genres', 'Num Votes', 'Release Date', 'Directors', 'Your Rating',
]

function makeCsv(fields, rows) {
  return Papa.unparse({
    fields,
    data: rows,
  })
}

function ratingRow({
  constId = 'tt0000001',
  rating = '8',
  title = 'Movie',
  type = 'movie',
  year = '2010',
} = {}) {
  return [
    constId, rating, '2024-01-01', title, title,
    `https://www.imdb.com/title/${constId}/`, type, '7.5', '120', year,
    'Drama', '1000', '2010-01-01', 'Director',
  ]
}

function watchlistRow({
  position = '1',
  title = 'Movie',
  type = 'movie',
  year = '2010',
  rating = '',
} = {}) {
  return [
    position, 'tt0000001', '2024-01-01', '2024-01-01', '', title, title,
    'https://www.imdb.com/title/tt0000001/', type, '7.5', '120', year,
    'Drama', '1000', '2010-01-01', 'Director', rating,
  ]
}

describe('parseImdbExport', () => {
  test('parses ratings CSV into films and TV shows with scores', () => {
    const csv = makeCsv(RATINGS_FIELDS, [
      ratingRow({
        title: 'The Matrix',
        type: 'movie',
        year: '1999',
        rating: '10',
      }),
      ratingRow({
        title: 'Breaking Bad',
        type: 'tvSeries',
        year: '2008–2013',
        rating: '9',
      }),
      ratingRow({
        title: 'Chernobyl',
        type: 'tvMiniSeries',
        year: '2019',
        rating: '10',
      }),
      ratingRow({
        title: 'The Normal Heart',
        type: 'tvMovie',
        year: '2014',
        rating: '7',
      }),
      ratingRow({
        title: 'Pilot Episode',
        type: 'tvEpisode',
        year: '2008',
        rating: '9',
      }),
      ratingRow({
        title: 'The Last of Us Game',
        type: 'videoGame',
        year: '2013',
        rating: '9',
      }),
      ratingRow({
        title: 'A Short Film',
        type: 'short',
        year: '2020',
        rating: '6',
      }),
    ])

    const {
      records, warnings 
    } = parseImdbExport(Buffer.from(csv, 'utf8'))

    assert.deepStrictEqual(warnings, [])
    assert.deepStrictEqual(records, [
      {
        category: 'films',
        title: 'The Matrix (1999)',
        label: 'watched',
        score: 5,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'tvshows',
        title: 'Breaking Bad (2008)',
        label: 'watched_all',
        score: 4.5,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'tvshows',
        title: 'Chernobyl (2019)',
        label: 'watched_all',
        score: 5,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'films',
        title: 'The Normal Heart (2014)',
        label: 'watched',
        score: 3.5,
        liked: false,
        season: null,
        episode: null,
      },
    ])
  })

  test('parses watchlist CSV (even with a Your Rating column) as plan to watch', () => {
    const csv = makeCsv(WATCHLIST_FIELDS, [
      watchlistRow({
        title: 'Dune',
        type: 'movie',
        year: '2021',
        rating: '9',
      }),
      watchlistRow({
        title: 'Severance',
        type: 'tvSeries',
        year: '2022',
      }),
      watchlistRow({
        title: 'An Episode',
        type: 'tvEpisode',
        year: '2022',
      }),
    ])

    const {
      records, warnings 
    } = parseImdbExport(Buffer.from(csv, 'utf8'))

    assert.deepStrictEqual(warnings, [])
    assert.deepStrictEqual(records, [
      {
        category: 'films',
        title: 'Dune (2021)',
        label: 'plan_to_watch',
        score: 0,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'tvshows',
        title: 'Severance (2022)',
        label: 'plan_to_watch',
        score: 0,
        liked: false,
        season: null,
        episode: null,
      },
    ])
  })

  test('strips BOM, collapses whitespace, handles quoted titles and missing years', () => {
    const csv = `\uFEFFConst,Your Rating,Date Rated,Title,Title Type,Year
tt1,8,2024-01-01,"The   Good, the Bad and the Ugly",Movie,1966
tt2,5,2024-01-01,"  Title Without Year  ",tvSeries,
tt3,4,2024-01-01,Title With Bad Year,movie,unknown
tt4,6,2024-01-01,,movie,2020
`

    const { records } = parseImdbExport(Buffer.from(csv, 'utf8'))

    assert.deepStrictEqual(
      records.map(record => [record.title, record.category, record.score]),
      [
        ['The Good, the Bad and the Ugly (1966)', 'films', 4],
        ['Title Without Year', 'tvshows', 2.5],
        ['Title With Bad Year', 'films', 2],
      ],
    )
  })

  test('uses 0 for missing or invalid scores but keeps rated rows as watched', () => {
    const csv = makeCsv(RATINGS_FIELDS, [
      ratingRow({
        title: 'Invalid Score',
        rating: '11',
      }),
      ratingRow({
        title: 'Missing Score',
        rating: '',
      }),
    ])

    const { records } = parseImdbExport(Buffer.from(csv, 'utf8'))

    assert.deepStrictEqual(
      records.map(record => [record.title, record.label, record.score]),
      [
        ['Invalid Score (2010)', 'watched', 0],
        ['Missing Score (2010)', 'watched', 0],
      ],
    )
  })

  test('truncates exports above the record limit with a warning', () => {
    const rows = Array.from(
      { length: 10_001 },
      (_, index) => ratingRow({ title: `Title ${index}` }),
    )
    const {
      records, warnings 
    } = parseImdbExport(Buffer.from(makeCsv(RATINGS_FIELDS, rows), 'utf8'))

    assert.strictEqual(records.length, 10_000)
    assert.deepStrictEqual(warnings, ['RECORDS_TRUNCATED'])
  })

  test('throws IMDB_INVALID_FILE for broken, non-CSV or foreign CSV files', () => {
    const invalidInputs = [
      null,
      'not a buffer',
      Buffer.alloc(0),
      Buffer.from('not a csv at all'),
      Buffer.from('Const,Title\n1,Movie'),
      Buffer.from('Title,Year\nMovie,2020'),
      Buffer.from([0x54, 0x00, 0x00]),
    ]

    for (const input of invalidInputs) {
      assert.throws(
        () => parseImdbExport(input),
        error => error.statusCode === 400 && error.code === 'IMDB_INVALID_FILE',
      )
    }
  })

  test('throws IMDB_EMPTY when the export has no usable entries', () => {
    const headerOnly = makeCsv(RATINGS_FIELDS, [])
    assert.throws(
      () => parseImdbExport(Buffer.from(headerOnly, 'utf8')),
      error => error.statusCode === 422 && error.code === 'IMDB_EMPTY',
    )

    const episodesOnly = makeCsv(RATINGS_FIELDS, [
      ratingRow({
        title: 'Episode',
        type: 'tvEpisode',
      }),
    ])
    assert.throws(
      () => parseImdbExport(Buffer.from(episodesOnly, 'utf8')),
      error => error.statusCode === 422 && error.code === 'IMDB_EMPTY',
    )
  })

  test('throws IMDB_FILE_TOO_LARGE for uploads above the limit', () => {
    const huge = new Uint8Array(10 * 1024 * 1024 + 1)
    assert.throws(
      () => parseImdbExport(huge),
      error => error.statusCode === 413 && error.code === 'IMDB_FILE_TOO_LARGE',
    )
  })
})
