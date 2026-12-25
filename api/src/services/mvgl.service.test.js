import {
  describe, test
} from 'node:test'
import assert from 'node:assert'
import { parseMvglExport } from './mvgl.service.js'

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

function bufferFromCsv(header, rows, prefix = '') {
  return Buffer.from(prefix + csvFrom(header, rows), 'utf8')
}

function bufferFromJson(value) {
  return Buffer.from(JSON.stringify(value), 'utf8')
}

describe('parseMvglExport', () => {
  test('maps CSV statuses and 1–10 ratings into Listify game labels and scores', () => {
    const header = [
      'Name', 'Platform', 'Status', 'Rating', 'Ownership Type', 'Priority',
      'Date Added', 'Started', 'Finished', 'Difficulty', 'Hours',
    ]
    const rows = [
      ['Playing Game', 'PC', 'Playing', '7', 'Digital Copy', 'High', '2026-01-01', '', '', '', ''],
      ['Continuous Game', 'PC', 'Continuously Playing', '9', '', '', '', '', '', '', ''],
      ['Replay Game', 'PC', 'Replaying', '5', '', '', '', '', '', '', ''],
      ['Completed Game', 'PC', 'Completed', '10', '', '', '', '', '', '', ''],
      ['On Hold Game', 'PC', 'On Hold', '', '', '', '', '', '', '', ''],
      ['Dropped Game', 'PC', 'Dropped', '4', '', '', '', '', '', '', ''],
      ['Backlog Game', 'PC', 'Plan to Play', '8/10', '', '', '', '', '', '', ''],
      ['Unknown Status', 'PC', 'Owned', '9', '', '', '', '', '', '', ''],
      ['', 'PC', 'Playing', '9', '', '', '', '', '', '', ''],
    ]

    const {
      records, warnings
    } = parseMvglExport(bufferFromCsv(header, rows))

    assert.deepStrictEqual(warnings, [])
    assert.deepStrictEqual(
      records.map(record => [record.category, record.title, record.label, record.score]),
      [
        ['games', 'Playing Game', 'playing_now', 3.5],
        ['games', 'Continuous Game', 'playing_now', 4.5],
        ['games', 'Replay Game', 'completed', 2.5],
        ['games', 'Completed Game', 'completed', 5],
        ['games', 'On Hold Game', 'on_hold', 0],
        ['games', 'Dropped Game', 'dropped', 2],
        ['games', 'Backlog Game', 'plan_to_play', 4],
      ],
    )
    for (const record of records) {
      assert.strictEqual(record.liked, false)
      assert.strictEqual(record.season, null)
      assert.strictEqual(record.episode, null)
    }
  })

  test('collapses repeated titles and platform rows by normalized title', () => {
    const header = ['Name', 'Platform', 'Status', 'Rating']
    const rows = [
      ['Hollow Knight', 'PC', 'Completed', '6'],
      ['  hollow    knight ', 'Nintendo Switch', 'Plan to Play', '9'],
      ['Celeste', 'PC', 'Playing', '7'],
      ['CELESTE', 'PlayStation 4', 'Dropped', '8'],
      ['Outer Wilds', 'PC', 'On Hold', '5'],
      ['outer wilds', 'Xbox Series X/S', 'Completed', '4'],
    ]

    const { records } = parseMvglExport(bufferFromCsv(header, rows))

    assert.deepStrictEqual(
      records.map(record => [record.title, record.label, record.score]),
      [
        ['Hollow Knight', 'completed', 4.5],
        ['Celeste', 'playing_now', 4],
        ['Outer Wilds', 'completed', 2.5],
      ],
    )
  })

  test('accepts a BOM, alternate headers and status tokens', () => {
    const header = ['Title', 'List', 'Score']
    const rows = [
      ['Game A', 'plan_to_play', '7'],
      ['Game B', 'continuously_playing', '--'],
      ['Game C', 'on-hold', 'N/A'],
      ['Game D', 'Replay', '8.5'],
    ]

    const { records } = parseMvglExport(bufferFromCsv(header, rows, '\uFEFF'))

    assert.deepStrictEqual(
      records.map(record => [record.title, record.label, record.score]),
      [
        ['Game A', 'plan_to_play', 3.5],
        ['Game B', 'playing_now', 0],
        ['Game C', 'on_hold', 0],
        ['Game D', 'completed', 4.5],
      ],
    )
  })

  test('parses JSON arrays with nested game objects', () => {
    const records = parseMvglExport(bufferFromJson([
      {
        title: 'Hades',
        status: 'Completed',
        rating: 9
      },
      {
        name: 'Celeste',
        status: 'continuously_playing',
        rating: null
      },
      {
        game: { name: 'Outer Wilds' },
        status: 'on_hold',
        score: '6'
      },
      { title: 'No Status' },
      {
        title: 'Unknown Status',
        status: 'Owned'
      },
    ])).records

    assert.deepStrictEqual(
      records.map(record => [record.title, record.label, record.score]),
      [
        ['Hades', 'completed', 4.5],
        ['Celeste', 'playing_now', 0],
        ['Outer Wilds', 'on_hold', 3],
      ],
    )
  })

  test('parses wrapped and status-grouped JSON exports', () => {
    const wrapped = parseMvglExport(bufferFromJson({
      data: {
        games: [
          {
            title: 'Portal',
            status: 'Plan to Play',
            rating: 10
          },
          {
            title: 'Doom',
            status: 'Dropped'
          },
        ],
      },
    })).records
    assert.deepStrictEqual(
      wrapped.map(record => [record.title, record.label, record.score]),
      [
        ['Portal', 'plan_to_play', 5],
        ['Doom', 'dropped', 0],
      ],
    )

    const grouped = parseMvglExport(bufferFromJson({
      playing: [{
        title: 'Doom',
        rating: 8
      }],
      completed: [{
        title: 'Portal',
        rating: 9
      }],
      plan_to_play: [{ title: 'Hades' }],
    })).records
    assert.deepStrictEqual(
      grouped.map(record => [record.title, record.label, record.score]),
      [
        ['Doom', 'playing_now', 4],
        ['Portal', 'completed', 4.5],
        ['Hades', 'plan_to_play', 0],
      ],
    )
  })

  test('truncates exports above the record limit with a warning', () => {
    const rows = Array.from({ length: 10_001 }, (_, index) => [
      `Game ${index}`,
      'Completed',
      '8',
    ])
    const {
      records, warnings
    } = parseMvglExport(bufferFromCsv(['Name', 'Status', 'Rating'], rows))

    assert.strictEqual(records.length, 10_000)
    assert.deepStrictEqual(warnings, ['RECORDS_TRUNCATED'])
  })

  test('throws MVGL_INVALID_FILE for invalid CSV, JSON or binary input', () => {
    const invalidInputs = [
      Buffer.from(''),
      Buffer.from('   \n'),
      Buffer.from('just some text'),
      Buffer.from('Title,Platform,Rating\nGame,PC,8'),
      Buffer.from('Platform,Status\nPC,Completed'),
      Buffer.from('{not json'),
      Buffer.from('[]'),
      Buffer.from('{"foo":"bar"}'),
      Buffer.from('[{"title":"Game"}]'),
      Buffer.from(new Uint8Array([0x00, 0x01, 0x02])),
      null,
    ]

    for (const input of invalidInputs) {
      assert.throws(
        () => parseMvglExport(input),
        error => error.statusCode === 400 && error.code === 'MVGL_INVALID_FILE',
      )
    }
  })

  test('throws MVGL_EMPTY when the export has no importable games', () => {
    assert.throws(
      () => parseMvglExport(Buffer.from('Name,Status,Rating\n')),
      error => error.statusCode === 422 && error.code === 'MVGL_EMPTY',
    )

    assert.throws(
      () => parseMvglExport(bufferFromCsv(
        ['Name', 'Status', 'Rating'],
        [
          ['Owned Game', 'Owned', '8'],
          ['', 'Completed', '9'],
        ],
      )),
      error => error.statusCode === 422 && error.code === 'MVGL_EMPTY',
    )

    assert.throws(
      () => parseMvglExport(bufferFromJson([
        {
          title: 'Owned Game',
          status: 'Owned'
        },
      ])),
      error => error.statusCode === 422 && error.code === 'MVGL_EMPTY',
    )
  })

  test('throws MVGL_FILE_TOO_LARGE for uploads above the limit', () => {
    const huge = new Uint8Array(10 * 1024 * 1024 + 1)
    assert.throws(
      () => parseMvglExport(huge),
      error => error.statusCode === 413 && error.code === 'MVGL_FILE_TOO_LARGE',
    )
  })
})
