import {
  describe, test
} from 'node:test'
import assert from 'node:assert'
import { parseStorygraphExport } from './storygraph.service.js'

const FULL_HEADER = [
  'Title', 'Authors', 'Contributors', 'ISBN/UID', 'Format', 'Read Status',
  'Date Added', 'Last Date Read', 'Dates Read', 'Read Count', 'Moods', 'Pace',
  'Character- or Plot-Driven?', 'Strong Character Development?',
  'Loveable Characters?', 'Diverse Characters?', 'Flawed Characters?',
  'Star Rating', 'Review', 'Content Warnings', 'Content Warning Description',
  'Tags', 'Owned?',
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
  base.Authors = 'Author'
  base['Read Status'] = 'read'
  base['Star Rating'] = '0'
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

describe('parseStorygraphExport', () => {
  test('maps reading statuses and rounds quarter stars to half points', () => {
    const rows = [
      row({
        Title: '  Before the Coffee Gets Cold  ',
        Authors: 'Toshikazu Kawaguchi',
        'Read Status': 'read',
        'Star Rating': '4.25',
      }),
      row({
        Title: 'Chlorine',
        Authors: 'Jade Song',
        'Read Status': 'read',
        'Star Rating': '3.75',
      }),
      row({
        Title: 'The Hounds of the Mórrígan',
        Authors: "Pat O'Shea",
        'Read Status': 'read',
        'Star Rating': '2.25',
      }),
      row({
        Title: '30 Days',
        Authors: 'Nicky Gumbel',
        'Read Status': 'currently-reading',
        'Star Rating': '5',
      }),
      row({
        Title: 'Coraline',
        Authors: 'Neil Gaiman',
        'Read Status': 'to-read',
        'Star Rating': '',
      }),
      row({
        Title: 'Abandoned Book',
        Authors: 'Someone',
        'Read Status': 'did-not-finish',
        'Star Rating': '2.25',
      }),
      row({
        Title: 'Paused Book',
        Authors: 'Someone Else',
        'Read Status': 'on-hold',
        'Star Rating': '1.25',
      }),
      row({
        Title: 'Mistborn (Mistborn, #1-3)',
        Authors: 'Brandon Sanderson, Isaac Stewart',
        'Read Status': 'read',
      }),
      row({
        Title: '',
        Authors: 'No Title',
        'Read Status': 'read',
      }),
      row({
        Title: 'Unknown Status',
        Authors: 'Author',
        'Read Status': 'someday',
      }),
    ]

    const {
      records, warnings
    } = parseStorygraphExport(bufferFrom(rows))

    assert.deepStrictEqual(warnings, [])
    assert.deepStrictEqual(
      records.map(record => [record.category, record.title, record.label, record.score]),
      [
        ['books', 'Before the Coffee Gets Cold - Toshikazu Kawaguchi', 'read', 4.5],
        ['books', 'Chlorine - Jade Song', 'read', 4],
        ['books', 'The Hounds of the Mórrígan - Pat O\'Shea', 'read', 2.5],
        ['books', '30 Days - Nicky Gumbel', 'read_now', 5],
        ['books', 'Coraline - Neil Gaiman', 'plan_to_read', 0],
        ['books', 'Abandoned Book - Someone', 'dropped', 2.5],
        ['books', 'Paused Book - Someone Else', 'on_hold', 1.5],
        ['books', 'Mistborn - Brandon Sanderson, Isaac Stewart', 'read', 0],
      ],
    )
    for (const record of records) {
      assert.strictEqual(record.liked, false)
      assert.strictEqual(record.season, null)
      assert.strictEqual(record.episode, null)
    }
  })

  test('accepts BOM, quoted commas, missing author and alternative header order', () => {
    const header = [
      'Title', 'Read Status', 'Star Rating', 'Authors', 'ISBN/UID',
    ]
    const rows = [
      {
        Title: 'Title, with comma',
        'Read Status': 'read',
        'Star Rating': '4,5',
        Authors: 'Last, First',
      },
      {
        Title: 'No Author',
        'Read Status': 'to-read',
        'Star Rating': '',
        Authors: '',
      },
      {
        Title: 'Clamped Rating',
        'Read Status': 'read',
        'Star Rating': '6',
        Authors: 'Author',
      },
      {
        Title: 'Unknown Rating',
        'Read Status': 'currently-reading',
        'Star Rating': 'Not Rated',
        Authors: 'Author',
      },
    ]
    const buffer = Buffer.from(
      `\uFEFF${csvFrom(header, rows.map(item => header.map(key => item[key] ?? '')))}`,
      'utf8',
    )

    const { records } = parseStorygraphExport(buffer)

    assert.deepStrictEqual(
      records.map(record => [record.title, record.label, record.score]),
      [
        ['Title, with comma - Last, First', 'read', 4.5],
        ['No Author', 'plan_to_read', 0],
        ['Clamped Rating - Author', 'read', 5],
        ['Unknown Rating - Author', 'read_now', 0],
      ],
    )
  })

  test('normalizes underscore and space status variants and header casing', () => {
    const header = [
      'TITLE', 'AUTHORS', 'READ STATUS', 'STAR RATING',
    ]
    const rows = [
      {
        TITLE: 'Underscore DNF',
        AUTHORS: 'Author',
        'READ STATUS': 'did_not_finish',
        'STAR RATING': '2',
      },
      {
        TITLE: 'Space Reading',
        AUTHORS: 'Author',
        'READ STATUS': 'currently reading',
        'STAR RATING': '3.5',
      },
      {
        TITLE: 'Underscore Hold',
        AUTHORS: 'Author',
        'READ STATUS': 'on_hold',
        'STAR RATING': '',
      },
      {
        TITLE: 'Finished Status',
        AUTHORS: 'Author',
        'READ STATUS': 'finished',
        'STAR RATING': '4',
      },
    ]
    const buffer = Buffer.from(
      csvFrom(header, rows.map(item => header.map(key => item[key] ?? ''))),
      'utf8',
    )

    const { records } = parseStorygraphExport(buffer)

    assert.deepStrictEqual(
      records.map(record => [record.title, record.label, record.score]),
      [
        ['Underscore DNF - Author', 'dropped', 2],
        ['Space Reading - Author', 'read_now', 3.5],
        ['Underscore Hold - Author', 'on_hold', 0],
        ['Finished Status - Author', 'read', 4],
      ],
    )
  })

  test('truncates exports above the record limit with a warning', () => {
    const rows = Array.from({ length: 10_001 }, (_, index) => row({ Title: `Book ${index}` }))
    const {
      records, warnings
    } = parseStorygraphExport(bufferFrom(rows))

    assert.strictEqual(records.length, 10_000)
    assert.deepStrictEqual(warnings, ['RECORDS_TRUNCATED'])
  })

  test('throws STORYGRAPH_INVALID_FILE for non-StoryGraph, empty or binary input', () => {
    const invalidInputs = [
      Buffer.from(''),
      Buffer.from('   \n'),
      Buffer.from('just some text'),
      Buffer.from('Title,Authors\nBook,Author'),
      Buffer.from('Title,Stars\nBook,4'),
      Buffer.from('Read Status,Star Rating\nread,4'),
      Buffer.from(new Uint8Array([0x00, 0x01, 0x02])),
      null,
    ]

    for (const input of invalidInputs) {
      assert.throws(
        () => parseStorygraphExport(input),
        error => error.statusCode === 400 && error.code === 'STORYGRAPH_INVALID_FILE',
      )
    }
  })

  test('throws STORYGRAPH_EMPTY when the export has no importable books', () => {
    assert.throws(
      () => parseStorygraphExport(Buffer.from('Title,Authors,Read Status\n')),
      error => error.statusCode === 422 && error.code === 'STORYGRAPH_EMPTY',
    )

    const rows = [
      row({
        Title: '',
        'Read Status': 'read',
      }),
      row({
        Title: 'Unknown Status',
        'Read Status': 'someday',
      }),
    ]
    assert.throws(
      () => parseStorygraphExport(bufferFrom(rows)),
      error => error.statusCode === 422 && error.code === 'STORYGRAPH_EMPTY',
    )
  })

  test('throws STORYGRAPH_FILE_TOO_LARGE for uploads above the limit', () => {
    const huge = new Uint8Array(10 * 1024 * 1024 + 1)
    assert.throws(
      () => parseStorygraphExport(huge),
      error => error.statusCode === 413 && error.code === 'STORYGRAPH_FILE_TOO_LARGE',
    )
  })
})
