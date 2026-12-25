import {
  describe, test
} from 'node:test'
import assert from 'node:assert'
import { parseGoodreadsExport } from './goodreads.service.js'

const FULL_HEADER = [
  'Book Id', 'Title', 'Author', 'Author l-f', 'Additional Authors', 'ISBN',
  'ISBN13', 'My Rating', 'Average Rating', 'Publisher', 'Binding',
  'Number of Pages', 'Year Published', 'Original Publication Year',
  'Date Read', 'Date Added', 'Bookshelves', 'Bookshelves with positions',
  'Exclusive Shelf', 'My Review', 'Spoiler', 'Private Notes', 'Read Count',
  'Owned Copies',
]

function csvCell(value) {
  const text = String(value ?? '')
  return `"${text.replace(/"/g, '""')}"`
}

function csvFrom(header, rows) {
  const lines = [header.map(csvCell).join(',')]
  for (const row of rows) {
    lines.push(row.map(csvCell).join(','))
  }
  return lines.join('\n')
}

function row(overrides = {}) {
  const base = Object.fromEntries(FULL_HEADER.map(key => [key, '']))
  base.Title = 'Book'
  base.Author = 'Author'
  base['Exclusive Shelf'] = 'read'
  base['My Rating'] = '0'
  base['Original Publication Year'] = '2000'
  return {
    ...base,
    ...overrides,
  }
}

function bufferFrom(rows, header = FULL_HEADER, prefix = '') {
  return Buffer.from(
    prefix + csvFrom(header, rows.map(item => header.map(key => item[key] ?? ''))),
    'utf8',
  )
}

describe('parseGoodreadsExport', () => {
  test('maps shelves to statuses and builds iTunes-style titles', () => {
    const rows = [
      row({
        Title: '  Dune (Dune, #1)  ',
        Author: 'Frank Herbert',
        'My Rating': '5',
        'Original Publication Year': '1965',
        'Year Published': '2010',
        'Exclusive Shelf': 'read',
      }),
      row({
        Title: 'The Hobbit',
        Author: 'J. R. R. Tolkien',
        'My Rating': '4',
        'Original Publication Year': '0',
        'Year Published': '1937',
        'Exclusive Shelf': 'currently-reading',
      }),
      row({
        Title: 'Mistborn (Mistborn, #1-3)',
        Author: 'Brandon Sanderson',
        'My Rating': '0',
        'Original Publication Year': '',
        'Year Published': '',
        'Exclusive Shelf': 'to-read',
      }),
      row({
        Title: 'Abandoned Book',
        Author: 'Someone',
        'My Rating': '2',
        'Exclusive Shelf': 'to-read',
        Bookshelves: 'dnf, fantasy',
      }),
      row({
        Title: 'Paused Book',
        Author: 'Someone Else',
        'My Rating': '3',
        'Exclusive Shelf': 'currently-reading',
        Bookshelves: 'on-hold',
      }),
      row({
        Title: 'Read Wins Over Custom Shelf',
        Author: 'Author',
        'My Rating': '1',
        'Exclusive Shelf': 'read',
        Bookshelves: 'did-not-finish, on-hold',
      }),
      row({
        Title: 'Unknown Shelf',
        Author: 'Author',
        'Exclusive Shelf': 'someday',
        Bookshelves: 'wishlist',
      }),
      row({
        Title: '',
        Author: 'No Title',
        'Exclusive Shelf': 'read',
      }),
    ]

    const {
      records, warnings
    } = parseGoodreadsExport(bufferFrom(rows))

    assert.deepStrictEqual(warnings, [])
    assert.deepStrictEqual(
      records.map(record => [record.category, record.title, record.label, record.score]),
      [
        ['books', 'Dune - Frank Herbert (1965)', 'read', 5],
        ['books', 'The Hobbit - J. R. R. Tolkien (1937)', 'read_now', 4],
        ['books', 'Mistborn - Brandon Sanderson', 'plan_to_read', 0],
        ['books', 'Abandoned Book - Someone (2000)', 'dropped', 2],
        ['books', 'Paused Book - Someone Else (2000)', 'on_hold', 3],
        ['books', 'Read Wins Over Custom Shelf - Author (2000)', 'read', 1],
      ],
    )
    for (const record of records) {
      assert.strictEqual(record.liked, false)
      assert.strictEqual(record.season, null)
      assert.strictEqual(record.episode, null)
    }
  })

  test('accepts BOM, quoted commas, missing author/year and alternative header order', () => {
    const header = [
      'Title', 'Exclusive Shelf', 'My Rating', 'Author', 'Author l-f',
      'Original Publication Year', 'Year Published', 'Bookshelves',
    ]
    const rows = [
      {
        Title: 'Title, with comma',
        'Exclusive Shelf': 'read',
        'My Rating': '4,5',
        Author: 'Last, First',
        'Original Publication Year': '1999',
      },
      {
        Title: 'No Author',
        'Exclusive Shelf': 'to-read',
        'My Rating': 'Not Rated',
        Author: '',
        'Original Publication Year': '0',
      },
      {
        Title: 'Author Fallback',
        'Exclusive Shelf': 'read',
        'My Rating': '6',
        'Author l-f': 'Fallback, Author',
        'Original Publication Year': ' abc ',
        'Year Published': '2001',
      },
    ]
    const buffer = Buffer.from(
      `\uFEFF${csvFrom(header, rows.map(item => header.map(key => item[key] ?? '')))}`,
      'utf8',
    )

    const { records } = parseGoodreadsExport(buffer)

    assert.deepStrictEqual(
      records.map(record => [record.title, record.label, record.score]),
      [
        ['Title, with comma - Last, First (1999)', 'read', 4.5],
        ['No Author', 'plan_to_read', 0],
        ['Author Fallback - Fallback, Author (2001)', 'read', 5],
      ],
    )
  })

  test('recognizes underscore shelf variants and custom exclusive shelves', () => {
    const rows = [
      row({
        Title: 'Underscore DNF',
        'Exclusive Shelf': 'currently-reading',
        Bookshelves: 'did_not_finish',
      }),
      row({
        Title: 'Underscore Hold',
        'Exclusive Shelf': 'to-read',
        Bookshelves: 'on_hold',
      }),
      row({
        Title: 'Custom Exclusive',
        'Exclusive Shelf': 'abandoned',
        Bookshelves: '',
      }),
      row({
        Title: 'Want To Read',
        'Exclusive Shelf': 'want-to-read',
      }),
    ]

    const { records } = parseGoodreadsExport(bufferFrom(rows))

    assert.deepStrictEqual(
      records.map(record => [record.title, record.label]),
      [
        ['Underscore DNF - Author (2000)', 'dropped'],
        ['Underscore Hold - Author (2000)', 'on_hold'],
        ['Custom Exclusive - Author (2000)', 'dropped'],
        ['Want To Read - Author (2000)', 'plan_to_read'],
      ],
    )
  })

  test('truncates exports above the record limit with a warning', () => {
    const rows = Array.from({ length: 10_001 }, (_, index) => row({ Title: `Book ${index}` }))
    const {
      records, warnings
    } = parseGoodreadsExport(bufferFrom(rows))

    assert.strictEqual(records.length, 10_000)
    assert.deepStrictEqual(warnings, ['RECORDS_TRUNCATED'])
  })

  test('throws GOODREADS_INVALID_FILE for non-Goodreads, empty or binary input', () => {
    const invalidInputs = [
      Buffer.from(''),
      Buffer.from('   \n'),
      Buffer.from('just some text'),
      Buffer.from('Title,Author\nBook,Author'),
      Buffer.from('Title,My Rating\nBook,4'),
      Buffer.from(new Uint8Array([0x00, 0x01, 0x02])),
      null,
    ]

    for (const input of invalidInputs) {
      assert.throws(
        () => parseGoodreadsExport(input),
        error => error.statusCode === 400 && error.code === 'GOODREADS_INVALID_FILE',
      )
    }
  })

  test('throws GOODREADS_EMPTY when the export has no importable books', () => {
    assert.throws(
      () => parseGoodreadsExport(Buffer.from('Title,Author,Exclusive Shelf,Bookshelves\n')),
      error => error.statusCode === 422 && error.code === 'GOODREADS_EMPTY',
    )

    const rows = [
      row({
        Title: '',
        'Exclusive Shelf': 'read',
      }),
      row({
        Title: 'Unknown Shelf',
        'Exclusive Shelf': 'someday',
      }),
    ]
    assert.throws(
      () => parseGoodreadsExport(bufferFrom(rows)),
      error => error.statusCode === 422 && error.code === 'GOODREADS_EMPTY',
    )
  })

  test('throws GOODREADS_FILE_TOO_LARGE for uploads above the limit', () => {
    const huge = new Uint8Array(10 * 1024 * 1024 + 1)
    assert.throws(
      () => parseGoodreadsExport(huge),
      error => error.statusCode === 413 && error.code === 'GOODREADS_FILE_TOO_LARGE',
    )
  })
})
