import {
  describe, test
} from 'node:test'
import assert from 'node:assert'
import { gzipSync } from 'node:zlib'
import { parseMalExport } from './mal.service.js'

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

function animeEntry({
  title = 'Anime',
  status = 'Watching',
  score = '0',
} = {}) {
  return `<anime>
    <series_animedb_id>1</series_animedb_id>
    <series_title><![CDATA[${title}]]></series_title>
    <my_score>${score}</my_score>
    <my_status>${status}</my_status>
  </anime>`
}

function mangaEntry({
  title = 'Manga',
  status = 'Reading',
  score = '0',
} = {}) {
  return `<manga>
    <series_mangadb_id>2</series_mangadb_id>
    <series_title><![CDATA[${title}]]></series_title>
    <my_score>${score}</my_score>
    <my_status>${status}</my_status>
  </manga>`
}

describe('parseMalExport', () => {
  test('parses gzipped anime export with status and score mapping', () => {
    const xml = malXml([
      animeEntry({
        title: 'Fullmetal Alchemist: Brotherhood',
        status: 'Completed',
        score: '10',
      }),
      animeEntry({
        title: 'Steins;Gate',
        status: 'Watching',
        score: '9',
      }),
      animeEntry({
        title: 'Mushishi',
        status: 'On-Hold',
        score: '0',
      }),
      animeEntry({
        title: 'Berserk',
        status: 'Dropped',
        score: '4',
      }),
      animeEntry({
        title: 'Monster',
        status: 'Plan to Watch',
        score: '0',
      }),
    ])
    const {
      records, warnings 
    } = parseMalExport(gzipSync(xml))

    assert.deepStrictEqual(warnings, [])
    assert.deepStrictEqual(records, [
      {
        category: 'anime',
        title: 'Fullmetal Alchemist: Brotherhood',
        label: 'watched_all',
        score: 5,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'anime',
        title: 'Steins;Gate',
        label: 'watching_now',
        score: 4.5,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'anime',
        title: 'Mushishi',
        label: 'on_hold',
        score: 0,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'anime',
        title: 'Berserk',
        label: 'dropped',
        score: 2,
        liked: false,
        season: null,
        episode: null,
      },
      {
        category: 'anime',
        title: 'Monster',
        label: 'plan_to_watch',
        score: 0,
        liked: false,
        season: null,
        episode: null,
      },
    ])
  })

  test('parses manga export and accepts plain XML', () => {
    const xml = malXml([
      mangaEntry({
        title: 'Berserk',
        status: 'Reading',
        score: '9',
      }),
      mangaEntry({
        title: 'Vagabond',
        status: 'Completed',
        score: '10',
      }),
      mangaEntry({
        title: 'Blame!',
        status: 'On-Hold',
        score: '0',
      }),
      mangaEntry({
        title: 'Gantz',
        status: 'Dropped',
        score: '5',
      }),
      mangaEntry({
        title: '20th Century Boys',
        status: 'Plan to Read',
        score: '0',
      }),
    ])
    const {
      records, warnings 
    } = parseMalExport(Buffer.from(xml))

    assert.deepStrictEqual(warnings, [])
    assert.deepStrictEqual(
      records.map(record => [record.category, record.title, record.label, record.score]),
      [
        ['manga', 'Berserk', 'read_now', 4.5],
        ['manga', 'Vagabond', 'read', 5],
        ['manga', 'Blame!', 'on_hold', 0],
        ['manga', 'Gantz', 'dropped', 2.5],
        ['manga', '20th Century Boys', 'plan_to_read', 0],
      ],
    )
  })

  test('accepts a single entry, strips BOM, collapses whitespace and handles entities', () => {
    const xml = `\uFEFF<?xml version="1.0" encoding="UTF-8"?>
      <myanimelist><anime>
        <series_title>  Re:Zero &amp; Friends  </series_title>
        <my_score>7.6</my_score>
        <my_status>  watching  </my_status>
      </anime></myanimelist>`
    const { records } = parseMalExport(Buffer.from(xml, 'utf8'))

    assert.strictEqual(records.length, 1)
    assert.strictEqual(records[0].title, 'Re:Zero & Friends')
    assert.strictEqual(records[0].score, 4)
    assert.strictEqual(records[0].label, 'watching_now')
  })

  test('skips entries with unknown statuses, empty titles or invalid scores', () => {
    const xml = malXml([
      animeEntry({
        title: 'Unknown Status',
        status: 'Rewatching',
      }),
      animeEntry({
        title: '',
        status: 'Watching',
      }),
      animeEntry({
        title: 'Bad Score',
        status: 'Completed',
        score: '99',
      }),
    ])
    const { records } = parseMalExport(Buffer.from(xml))

    assert.deepStrictEqual(
      records.map(record => [record.title, record.score]),
      [['Bad Score', 5]],
    )
  })

  test('truncates exports above the record limit with a warning', () => {
    const entries = Array.from(
      { length: 10_001 },
      (_, index) => `<anime><series_title>Title ${index}</series_title><my_status>Watching</my_status></anime>`,
    ).join('\n')
    const {
      records, warnings 
    } = parseMalExport(Buffer.from(malXml(entries)))

    assert.strictEqual(records.length, 10_000)
    assert.deepStrictEqual(warnings, ['RECORDS_TRUNCATED'])
  })

  test('throws MAL_INVALID_FILE for broken gzip or non-MAL XML', () => {
    assert.throws(
      () => parseMalExport(new Uint8Array([0x1f, 0x8b, 0x00, 0x01])),
      error => error.statusCode === 400 && error.code === 'MAL_INVALID_FILE',
    )
    assert.throws(
      () => parseMalExport(Buffer.from('not xml at all')),
      error => error.statusCode === 400 && error.code === 'MAL_INVALID_FILE',
    )
    assert.throws(
      () => parseMalExport(Buffer.from('<root><anime /></root>')),
      error => error.statusCode === 400 && error.code === 'MAL_INVALID_FILE',
    )
  })

  test('throws MAL_EMPTY when the export has no usable entries', () => {
    assert.throws(
      () => parseMalExport(Buffer.from(malXml(''))),
      error => error.statusCode === 422 && error.code === 'MAL_EMPTY',
    )
  })

  test('throws MAL_FILE_TOO_LARGE for uploads above the limit', () => {
    const huge = new Uint8Array(10 * 1024 * 1024 + 1)
    assert.throws(
      () => parseMalExport(huge),
      error => error.statusCode === 413 && error.code === 'MAL_FILE_TOO_LARGE',
    )
  })

  test('throws MAL_FILE_TOO_LARGE when decompressed content is too large', () => {
    const hugeXml = Buffer.concat([
      Buffer.from('<myanimelist>'),
      Buffer.alloc(51 * 1024 * 1024, 0x20),
      Buffer.from('</myanimelist>'),
    ])
    const compressed = gzipSync(hugeXml)
    assert.ok(compressed.byteLength < 10 * 1024 * 1024)
    assert.throws(
      () => parseMalExport(compressed),
      error => error.statusCode === 413 && error.code === 'MAL_FILE_TOO_LARGE',
    )
  })
})
