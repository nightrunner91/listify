import {
  describe, test
} from 'node:test'
import assert from 'node:assert'
import { parseHltbExport } from './hltb.service.js'

const FULL_HEADER = [
  'Title', 'Platform', 'Playing', 'Backlog', 'Replay', 'Stalled', 'Blocked',
  'Ignored', 'Custom-3', 'Completed', 'Retired', 'Retired Notes', 'Start Date',
  'Completion Date', 'Playthrough', 'Progress', 'Main Story',
  'Main Story Notes', 'Main + Extras', 'Main + Extras Notes', 'Completionist',
  'Completionist Notes', 'Speed Any%', 'Speed Any% Notes', 'Speed 100%',
  'Speed 100% Notes', 'Co-Op', 'Multi-Player', 'General Notes', 'Storefront',
  'Review', 'Review Notes', 'Added', 'Updated',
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

function fullRow(overrides = {}) {
  const base = Object.fromEntries(FULL_HEADER.map(key => [key, '']))
  base.Title = 'Game'
  base.Platform = 'PC'
  base.Review = '0'
  return {
    ...base,
    ...overrides 
  }
}

function bufferFromCsv(header, rows, prefix = '') {
  return Buffer.from(prefix + csvFrom(header, rows.map(row => (
    row && typeof row === 'object' && !Array.isArray(row)
      ? FULL_HEADER.map(key => row[key] ?? '')
      : row
  ))), 'utf8')
}

describe('parseHltbExport', () => {
  test('maps list flags, review scores and skips unknown list columns', () => {
    const rows = [
      fullRow({
        Title: '  Fate/Samurai Remnant, Director\'s Cut  ',
        Playing: '',
        Completed: 'X',
        Review: '80',
      }),
      fullRow({
        Title: 'Hades',
        Playing: 'X',
        Backlog: 'X',
        Review: '85',
      }),
      fullRow({
        Title: 'Anthem',
        Backlog: 'X',
        Retired: 'X',
        Review: '--',
      }),
      fullRow({
        Title: 'Stalled Game',
        Stalled: '✓',
        Review: '0',
      }),
      fullRow({
        Title: 'Blocked Game',
        Blocked: 'X',
        Review: '5',
      }),
      fullRow({
        Title: 'Backlog Game',
        Backlog: 'X',
        Review: '100',
      }),
      fullRow({
        Title: 'Replay Game',
        Replay: 'X',
        Review: '95',
      }),
      fullRow({
        Title: 'Ignored Game',
        Ignored: 'X',
        Review: '90',
      }),
      fullRow({
        Title: 'Custom Only Game',
        'Custom-3': 'X',
      }),
      fullRow({
        Title: 'Completed Wins',
        Playing: 'X',
        Completed: 'X',
        Retired: 'X',
      }),
      fullRow({
        Title: '',
        Playing: 'X',
        Review: '90',
      }),
    ]

    const {
      records, warnings 
    } = parseHltbExport(bufferFromCsv(FULL_HEADER, rows))

    assert.deepStrictEqual(warnings, [])
    assert.deepStrictEqual(
      records.map(record => [record.category, record.title, record.label, record.score]),
      [
        ['games', "Fate/Samurai Remnant, Director's Cut", 'completed', 4],
        ['games', 'Hades', 'playing_now', 4.5],
        ['games', 'Anthem', 'dropped', 0],
        ['games', 'Stalled Game', 'on_hold', 0],
        ['games', 'Blocked Game', 'on_hold', 0.5],
        ['games', 'Backlog Game', 'plan_to_play', 5],
        ['games', 'Replay Game', 'completed', 5],
        ['games', 'Completed Wins', 'completed', 0],
      ],
    )
    for (const record of records) {
      assert.strictEqual(record.liked, false)
      assert.strictEqual(record.season, null)
      assert.strictEqual(record.episode, null)
    }
  })

  test('collapses repeated playthrough rows by normalized title', () => {
    const rows = [
      fullRow({
        Title: 'Hollow Knight',
        Replay: 'X',
        Review: '70',
      }),
      fullRow({
        Title: '  hollow    knight ',
        Playing: 'X',
        Review: '90',
      }),
      fullRow({
        Title: 'Celeste',
        Backlog: 'X',
        Review: '',
      }),
      fullRow({
        Title: 'CELESTE',
        Completed: 'X',
        Review: '80',
      }),
    ]

    const { records } = parseHltbExport(bufferFromCsv(FULL_HEADER, rows))

    assert.deepStrictEqual(
      records.map(record => [record.title, record.label, record.score]),
      [
        ['Hollow Knight', 'completed', 4.5],
        ['Celeste', 'completed', 4],
      ],
    )
  })

  test('accepts a BOM, a legacy duplicate Completed column and empty headers', () => {
    const header = [
      'Title', 'Platform', 'Playing', 'Backlog', 'Replay', 'Stalled',
      'Blocked', '', 'Completed', 'Retired', 'Completed', 'Progress',
      'Main Story', 'Main Story Notes', 'Main + Extras', 'Main + Extras Notes',
      'Completionist', 'Completionist Notes', 'Speed Any%', 'Speed Any% Notes',
      'Speed 100%', 'Speed 100% Notes', 'Co-Op', 'Multi-Player', 'General Notes',
      'Storefront', 'Review', 'Review Notes', 'Added', 'Updated',
    ]
    const rows = [
      [
        'Fate/Samurai Remnant', 'Nintendo Switch', '', '', '', '', '', '',
        '✓', '', '2023-10-05', '34:28:00', '--', '', '23:44:00',
        'Notes, with commas', '34:28:00', 'All endings', '--', '', '--', '',
        '--', '--', '', 'Nintendo eShop', '80', '',
        '2023-09-28 14:28:01', '2023-10-05 12:30:06',
      ],
      [
        'Other Game', 'PC', 'X', '', '', '', '', '', '', '', '', '', '', '',
        '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
      ],
    ]
    const buffer = Buffer.from(
      `\uFEFF${csvFrom(header, rows)}`,
      'utf8',
    )

    const { records } = parseHltbExport(buffer)
    assert.deepStrictEqual(
      records.map(record => [record.title, record.label, record.score]),
      [
        ['Fate/Samurai Remnant', 'completed', 4],
        ['Other Game', 'playing_now', 0],
      ],
    )
  })

  test('accepts exports without a Review column and treats bad scores as unrated', () => {
    const withoutReview = parseHltbExport(
      bufferFromCsv(['Title', 'Playing'], [['No Review Column', 'X']]),
    )
    assert.deepStrictEqual(
      withoutReview.records.map(record => [record.title, record.label, record.score]),
      [['No Review Column', 'playing_now', 0]],
    )

    const header = ['Title', 'Playing', 'Review']
    const rows = [
      ['Unrated', 'X', 'Not Rated'],
      ['Zero', 'X', '0'],
      ['Clamped', 'X', '150'],
      ['Fraction', 'X', '85'],
    ]
    const { records } = parseHltbExport(bufferFromCsv(header, rows))

    assert.deepStrictEqual(
      records.map(record => [record.title, record.score]),
      [
        ['Unrated', 0],
        ['Zero', 0],
        ['Clamped', 5],
        ['Fraction', 4.5],
      ],
    )
  })

  test('truncates exports above the record limit with a warning', () => {
    const rows = Array.from({ length: 10_001 }, (_, index) => [
      `Game ${index}`,
      'X',
      '0',
    ])
    const {
      records, warnings 
    } = parseHltbExport(
      bufferFromCsv(['Title', 'Playing', 'Review'], rows),
    )

    assert.strictEqual(records.length, 10_000)
    assert.deepStrictEqual(warnings, ['RECORDS_TRUNCATED'])
  })

  test('throws HLTB_INVALID_FILE for non-HLTB, empty or binary input', () => {
    const invalidInputs = [
      Buffer.from(''),
      Buffer.from('   \n'),
      Buffer.from('just some text'),
      Buffer.from('Title,Platform,Review\nGame,PC,80'),
      Buffer.from(new Uint8Array([0x00, 0x01, 0x02])),
      null,
    ]

    for (const input of invalidInputs) {
      assert.throws(
        () => parseHltbExport(input),
        error => error.statusCode === 400 && error.code === 'HLTB_INVALID_FILE',
      )
    }
  })

  test('throws HLTB_EMPTY when the export has no importable games', () => {
    assert.throws(
      () => parseHltbExport(Buffer.from('Title,Platform,Playing,Backlog\n')),
      error => error.statusCode === 422 && error.code === 'HLTB_EMPTY',
    )

    const rows = [
      fullRow({
        Title: 'Ignored Game',
        Ignored: 'X' 
      }),
      fullRow({ Title: 'No Lists' }),
      fullRow({
        Title: '',
        Playing: 'X' 
      }),
    ]
    assert.throws(
      () => parseHltbExport(bufferFromCsv(FULL_HEADER, rows)),
      error => error.statusCode === 422 && error.code === 'HLTB_EMPTY',
    )
  })

  test('throws HLTB_FILE_TOO_LARGE for uploads above the limit', () => {
    const huge = new Uint8Array(10 * 1024 * 1024 + 1)
    assert.throws(
      () => parseHltbExport(huge),
      error => error.statusCode === 413 && error.code === 'HLTB_FILE_TOO_LARGE',
    )
  })
})
