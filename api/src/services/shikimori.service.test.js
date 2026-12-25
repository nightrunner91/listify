import {
  describe, test
} from 'node:test'
import assert from 'node:assert'
import { gzipSync } from 'node:zlib'
import { parseShikimoriExport } from './shikimori.service.js'

function jsonExport(entries) {
  return Buffer.from(JSON.stringify(entries), 'utf8')
}

function shikimoriJson(overrides = {}) {
  return {
    target_title: 'Title',
    target_title_ru: 'Название',
    target_id: 1,
    target_type: 'Anime',
    status: 'completed',
    score: 0,
    episodes: 0,
    ...overrides,
  }
}

function malXml(body) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<myanimelist>
  <myinfo>
    <user_id>123</user_id>
    <user_name>test</user_name>
  </myinfo>
  ${body}
</myanimelist>`
}

describe('parseShikimoriExport', () => {
  test('parses JSON anime export with status and score mapping', () => {
    const {
      records, warnings 
    } = parseShikimoriExport(jsonExport([
      shikimoriJson({
        target_title: 'Fullmetal Alchemist: Brotherhood',
        status: 'completed',
        score: 10,
      }),
      shikimoriJson({
        target_title: 'Steins;Gate',
        status: 'watching',
        score: 9,
      }),
      shikimoriJson({
        target_title: 'Mushishi',
        status: 'on_hold',
        score: 0,
      }),
      shikimoriJson({
        target_title: 'Berserk',
        status: 'dropped',
        score: 4,
      }),
      shikimoriJson({
        target_title: 'Monster',
        status: 'planned',
        score: 0,
      }),
      shikimoriJson({
        target_title: 'Cowboy Bebop',
        status: 'rewatching',
        score: 8,
      }),
    ]))

    assert.deepStrictEqual(warnings, [])
    assert.deepStrictEqual(
      records.map(record => [record.category, record.title, record.label, record.score]),
      [
        ['anime', 'Fullmetal Alchemist: Brotherhood', 'watched_all', 5],
        ['anime', 'Steins;Gate', 'watching_now', 4.5],
        ['anime', 'Mushishi', 'on_hold', 0],
        ['anime', 'Berserk', 'dropped', 2],
        ['anime', 'Monster', 'plan_to_watch', 0],
        ['anime', 'Cowboy Bebop', 'watching_now', 4],
      ],
    )
    assert.strictEqual(records[0].liked, false)
    assert.strictEqual(records[0].season, null)
    assert.strictEqual(records[0].episode, null)
  })

  test('parses JSON manga export and falls back to the Russian title', () => {
    const entries = [
      shikimoriJson({
        target_title_ru: 'Берсерк',
        target_type: 'Manga',
        status: 'reading',
        score: 9,
      }),
      shikimoriJson({
        target_title_ru: 'Вагабонд',
        target_type: 'Manga',
        status: 'completed',
        score: 10,
      }),
      shikimoriJson({
        target_title_ru: 'Blame!',
        target_type: 'Manga',
        status: 'on_hold',
      }),
      shikimoriJson({
        target_title_ru: 'Gantz',
        target_type: 'Manga',
        status: 'dropped',
      }),
      shikimoriJson({
        target_title_ru: '20th Century Boys',
        target_type: 'Manga',
        status: 'planned',
      }),
      shikimoriJson({
        target_title_ru: 'Акира',
        target_type: 'Manga',
        status: 'rereading',
      }),
    ]
    for (const entry of entries) delete entry.target_title

    const { records } = parseShikimoriExport(Buffer.from(JSON.stringify(entries)))
    assert.deepStrictEqual(
      records.map(record => [record.category, record.title, record.label, record.score]),
      [
        ['manga', 'Берсерк', 'read_now', 4.5],
        ['manga', 'Вагабонд', 'read', 5],
        ['manga', 'Blame!', 'on_hold', 0],
        ['manga', 'Gantz', 'dropped', 0],
        ['manga', '20th Century Boys', 'plan_to_read', 0],
        ['manga', 'Акира', 'read_now', 0],
      ],
    )
  })

  test('collapses whitespace, strips BOM and accepts a single JSON object root', () => {
    const xml = '\uFEFF' + JSON.stringify({
      anime: [{
        target_title: '  Re:Zero   & Friends  ',
        status: 'watching',
        score: 7.6,
      }],
      manga: [{
        target_title: 'One Piece',
        status: 'watching',
        score: 9,
      }],
    })
    const { records } = parseShikimoriExport(Buffer.from(xml, 'utf8'))

    assert.deepStrictEqual(
      records.map(record => [record.category, record.title, record.label, record.score]),
      [
        ['anime', 'Re:Zero & Friends', 'watching_now', 4],
        ['manga', 'One Piece', 'read_now', 4.5],
      ],
    )
  })

  test('parses MAL-compatible XML and gzipped XML exports', () => {
    const xml = malXml(`
      <anime>
        <series_title><![CDATA[Berserk]]></series_title>
        <my_score>10</my_score>
        <my_status>Watching</my_status>
      </anime>
      <manga>
        <series_title><![CDATA[Vagabond]]></series_title>
        <my_score>9</my_score>
        <my_status>Reading</my_status>
      </manga>
    `)

    for (const input of [Buffer.from(xml), gzipSync(xml)]) {
      const { records } = parseShikimoriExport(input)
      assert.deepStrictEqual(
        records.map(record => [record.category, record.title, record.label, record.score]),
        [
          ['anime', 'Berserk', 'watching_now', 5],
          ['manga', 'Vagabond', 'read_now', 4.5],
        ],
      )
    }
  })

  test('skips entries with unknown statuses, empty titles or unknown target types', () => {
    const { records } = parseShikimoriExport(jsonExport([
      shikimoriJson({
        target_title: 'Unknown Status',
        status: 'paused',
      }),
      shikimoriJson({
        target_title: '',
        target_title_ru: '',
        status: 'completed',
      }),
      shikimoriJson({
        target_title: 'Unknown Type',
        target_type: 'Book',
        status: 'completed',
      }),
      shikimoriJson({
        target_title: 'Clamped Score',
        status: 'completed',
        score: 99,
      }),
    ]))

    assert.deepStrictEqual(
      records.map(record => [record.title, record.score]),
      [['Clamped Score', 5]],
    )
  })

  test('truncates exports above the record limit with a warning', () => {
    const entries = Array.from(
      { length: 10_001 },
      (_, index) => shikimoriJson({
        target_title: `Title ${index}`,
        status: 'watching',
      }),
    )
    const {
      records, warnings 
    } = parseShikimoriExport(jsonExport(entries))

    assert.strictEqual(records.length, 10_000)
    assert.deepStrictEqual(warnings, ['RECORDS_TRUNCATED'])
  })

  test('throws SHIKIMORI_INVALID_FILE for broken JSON or XML', () => {
    assert.throws(
      () => parseShikimoriExport(Buffer.from('not json at all')),
      error => error.statusCode === 400 && error.code === 'SHIKIMORI_INVALID_FILE',
    )
    assert.throws(
      () => parseShikimoriExport(Buffer.from('{broken')),
      error => error.statusCode === 400 && error.code === 'SHIKIMORI_INVALID_FILE',
    )
    assert.throws(
      () => parseShikimoriExport(Buffer.from('{}')),
      error => error.statusCode === 400 && error.code === 'SHIKIMORI_INVALID_FILE',
    )
    assert.throws(
      () => parseShikimoriExport(new Uint8Array([0x1f, 0x8b, 0x00, 0x01])),
      error => error.statusCode === 400 && error.code === 'SHIKIMORI_INVALID_FILE',
    )
    assert.throws(
      () => parseShikimoriExport(Buffer.from('<root><anime /></root>')),
      error => error.statusCode === 400 && error.code === 'SHIKIMORI_INVALID_FILE',
    )
  })

  test('throws SHIKIMORI_EMPTY when the export has no usable entries', () => {
    assert.throws(
      () => parseShikimoriExport(jsonExport([])),
      error => error.statusCode === 422 && error.code === 'SHIKIMORI_EMPTY',
    )
    assert.throws(
      () => parseShikimoriExport(Buffer.from(malXml(''))),
      error => error.statusCode === 422 && error.code === 'SHIKIMORI_EMPTY',
    )
  })

  test('throws SHIKIMORI_FILE_TOO_LARGE for uploads above the limit', () => {
    const huge = new Uint8Array(10 * 1024 * 1024 + 1)
    assert.throws(
      () => parseShikimoriExport(huge),
      error => error.statusCode === 413 && error.code === 'SHIKIMORI_FILE_TOO_LARGE',
    )
  })

  test('throws SHIKIMORI_FILE_TOO_LARGE when decompressed content is too large', () => {
    const hugeXml = Buffer.concat([
      Buffer.from('<myanimelist>'),
      Buffer.alloc(51 * 1024 * 1024, 0x20),
      Buffer.from('</myanimelist>'),
    ])
    const compressed = gzipSync(hugeXml)
    assert.ok(compressed.byteLength < 10 * 1024 * 1024)
    assert.throws(
      () => parseShikimoriExport(compressed),
      error => error.statusCode === 413 && error.code === 'SHIKIMORI_FILE_TOO_LARGE',
    )
  })
})
