import {
  describe, test 
} from 'node:test'
import assert from 'node:assert'
import {
  buildPreview,
  dedupeRecords,
  insertRecords,
  MAX_EXTERNAL_RECORDS,
  normalizeTitle,
  sanitizeRecord,
  validateExternalCommitPayload,
} from './import.service.js'

describe('normalizeTitle', () => {
  test('trims, collapses whitespace and lowercases', () => {
    assert.strictEqual(normalizeTitle('  Portal   2  '), 'portal 2')
    assert.strictEqual(normalizeTitle('HALF-LIFE'), 'half-life')
    assert.strictEqual(normalizeTitle(null), '')
  })
})

describe('sanitizeRecord', () => {
  test('preserves native import semantics', () => {
    const record = sanitizeRecord({
      title: '  Portal 2  ',
      label: 'completed',
      score: 12,
      liked: true,
      season: 99999,
      episode: -3,
    }, 'games')

    assert.deepStrictEqual(record, {
      category: 'games',
      title: '  Portal 2  ',
      score: 5,
      liked: true,
      label: 'completed',
      season: 9999,
      episode: 0,
    })
  })

  test('accepts half-point scores and drops non-numeric scores', () => {
    assert.strictEqual(sanitizeRecord({ label: 'watched' }, 'films'), null)
    assert.strictEqual(sanitizeRecord({ title: 'Film' }, 'films'), null)
    assert.strictEqual(sanitizeRecord({
      title: '',
      label: 'watched' 
    }, 'films'), null)

    const half = sanitizeRecord({
      title: 'Film',
      label: 'watched',
      score: 4.5 
    }, 'films')
    assert.strictEqual(half.score, 4.5)

    const rounded = sanitizeRecord({
      title: 'Film',
      label: 'watched',
      score: 4.2
    }, 'films')
    assert.strictEqual(rounded.score, 4)

    const nonNumeric = sanitizeRecord({
      title: 'Film',
      label: 'watched',
      score: '4.5'
    }, 'films')
    assert.strictEqual(nonNumeric.score, 0)
  })

  test('trims and enforces allowed labels for external imports', () => {
    const record = sanitizeRecord(
      {
        title: '  Film  ',
        label: ' watched ',
        score: 4,
        liked: true 
      },
      'films',
      {
        allowedLabels: ['watched', 'plan_to_watch'],
        trimTitle: true 
      },
    )
    assert.deepStrictEqual(record, {
      category: 'films',
      title: 'Film',
      score: 4,
      liked: true,
      label: 'watched',
      season: null,
      episode: null,
    })

    assert.strictEqual(
      sanitizeRecord(
        {
          title: 'Film',
          label: 'completed' 
        },
        'films',
        {
          allowedLabels: ['watched'],
          trimTitle: true 
        },
      ),
      null,
    )
  })
})

describe('dedupeRecords', () => {
  const existing = [
    {
      category: 'games',
      title: 'Portal 2' 
    },
    {
      category: 'films',
      title: 'Dune (2021)' 
    },
  ]

  test('dedupes normalized titles against existing records and payload', () => {
    const candidates = [
      {
        category: 'games',
        title: '  portal   2 ',
        label: 'completed' 
      },
      {
        category: 'games',
        title: 'Half-Life',
        label: 'completed' 
      },
      {
        category: 'games',
        title: 'HALF-LIFE',
        label: 'playing_now' 
      },
    ]
    const {
      toAdd, duplicates 
    } = dedupeRecords(candidates, existing, {
      normalize: true,
      dedupePayload: true,
    })

    assert.strictEqual(toAdd.length, 1)
    assert.strictEqual(toAdd[0].title, 'Half-Life')
    assert.deepStrictEqual(duplicates, [
      {
        title: '  portal   2 ',
        label: 'completed' 
      },
      {
        title: 'HALF-LIFE',
        label: 'playing_now' 
      },
    ])
  })

  test('native mode keeps payload duplicates and raw lowercase matching', () => {
    const candidates = [
      {
        category: 'games',
        title: 'Portal 2',
        label: 'completed' 
      },
      {
        category: 'games',
        title: 'New Game',
        label: 'completed' 
      },
      {
        category: 'games',
        title: 'new game',
        label: 'completed' 
      },
    ]
    const {
      toAdd, duplicates 
    } = dedupeRecords(candidates, existing, {
      normalize: false,
      dedupePayload: false,
    })

    assert.strictEqual(toAdd.length, 2)
    assert.strictEqual(duplicates.length, 1)
    assert.strictEqual(toAdd[0].title, 'New Game')
    assert.strictEqual(toAdd[1].title, 'new game')
  })
})

describe('buildPreview', () => {
  test('returns normalized preview with duplicates and warnings', () => {
    const records = [
      {
        category: 'games',
        title: 'Portal 2',
        label: 'completed',
        score: 0,
        liked: false 
      },
      {
        category: 'games',
        title: '  Portal  2 ',
        label: 'playing_now',
        score: 3,
        liked: true 
      },
      {
        category: 'games',
        title: 'Half-Life 2',
        label: 'completed',
        score: 0,
        liked: false 
      },
      {
        category: 'games',
        title: 'Bad label',
        label: 'watched' 
      },
      {
        category: 'games',
        title: '',
        label: 'completed' 
      },
    ]
    const preview = buildPreview(
      'steam',
      records,
      [{
        category: 'games',
        title: 'half-life 2' 
      }],
      ['RECENT_PLAYED_UNAVAILABLE'],
    )

    assert.strictEqual(preview.source, 'steam')
    assert.strictEqual(preview.total, 3)
    assert.deepStrictEqual(preview.toAdd, [
      {
        category: 'games',
        title: 'Portal 2',
        label: 'completed',
        score: 0,
        liked: false 
      },
    ])
    assert.deepStrictEqual(preview.duplicates, [
      {
        title: 'Portal  2',
        label: 'playing_now' 
      },
      {
        title: 'Half-Life 2',
        label: 'completed' 
      },
    ])
    assert.deepStrictEqual(preview.warnings, ['RECENT_PLAYED_UNAVAILABLE'])
  })

  test('rejects unknown sources', () => {
    assert.throws(
      () => buildPreview('unknown', [], []),
      error => error.statusCode === 400 && error.code === 'VALIDATION_ERROR',
    )
  })

  test('supports multi-category MAL previews with category on duplicates', () => {
    const records = [
      {
        category: 'anime',
        title: 'Berserk',
        label: 'watched_all',
        score: 4,
        liked: false,
      },
      {
        category: 'manga',
        title: 'Berserk',
        label: 'read_now',
        score: 0,
        liked: false,
      },
      {
        category: 'anime',
        title: 'Monster',
        label: 'plan_to_watch',
        score: 0,
        liked: false,
      },
      {
        category: 'films',
        title: 'Not a MAL category',
        label: 'watched',
      },
    ]
    const preview = buildPreview('mal', records, [
      {
        category: 'anime',
        title: 'monster',
      },
    ])

    assert.strictEqual(preview.source, 'mal')
    assert.strictEqual(preview.total, 3)
    assert.deepStrictEqual(preview.toAdd, [
      {
        category: 'anime',
        title: 'Berserk',
        label: 'watched_all',
        score: 4,
        liked: false,
      },
      {
        category: 'manga',
        title: 'Berserk',
        label: 'read_now',
        score: 0,
        liked: false,
      },
    ])
    assert.deepStrictEqual(preview.duplicates, [
      {
        category: 'anime',
        title: 'Monster',
        label: 'plan_to_watch',
      },
    ])
  })
})

describe('validateExternalCommitPayload', () => {
  const valid = {
    category: 'films',
    title: ' Dune (2021) ',
    label: 'watched',
    score: 4,
    liked: true,
  }

  test('accepts half-point scores', () => {
    const result = validateExternalCommitPayload('letterboxd', [{
      ...valid,
      score: 4.5,
    }])
    assert.strictEqual(result[0].score, 4.5)
  })

  test('accepts and normalizes valid records', () => {
    assert.deepStrictEqual(validateExternalCommitPayload('letterboxd', [valid]), [
      {
        category: 'films',
        title: 'Dune (2021)',
        label: 'watched',
        score: 4,
        liked: true,
        season: null,
        episode: null,
      },
    ])
  })

  test('applies defaults for optional score and liked', () => {
    const result = validateExternalCommitPayload('steam', [
      {
        category: 'games',
        title: 'Portal',
        label: 'completed' 
      },
    ])
    assert.strictEqual(result[0].score, 0)
    assert.strictEqual(result[0].liked, false)
  })

  test('rejects invalid source, category, label, score, liked and title', () => {
    const cases = [
      ['unknown', [valid]],
      ['letterboxd', 'not-array'],
      ['letterboxd', [{
        ...valid,
        category: 'games' 
      }]],
      ['letterboxd', [{
        ...valid,
        label: 'completed' 
      }]],
      ['letterboxd', [{
        ...valid,
        score: -1 
      }]],
      ['letterboxd', [{
        ...valid,
        score: 6
      }]],
      ['letterboxd', [{
        ...valid,
        score: 4.3
      }]],
      ['letterboxd', [{
        ...valid,
        liked: 'yes' 
      }]],
      ['letterboxd', [{
        ...valid,
        title: '   ' 
      }]],
      ['letterboxd', [{
        ...valid,
        title: 'x'.repeat(501) 
      }]],
      ['letterboxd', [null]],
    ]

    for (const [source, records] of cases) {
      assert.throws(
        () => validateExternalCommitPayload(source, records),
        error => error.statusCode === 400 && error.code === 'VALIDATION_ERROR',
        `expected failure for ${source} / ${JSON.stringify(records)?.slice(0, 80)}`,
      )
    }
  })

  test('accepts and validates both categories for MAL', () => {
    const result = validateExternalCommitPayload('mal', [
      {
        category: 'anime',
        title: ' Berserk ',
        label: 'watched_all',
        score: 5,
      },
      {
        category: 'manga',
        title: 'Berserk',
        label: 'read_now',
      },
    ])
    assert.deepStrictEqual(result.map(record => [record.category, record.label]), [
      ['anime', 'watched_all'],
      ['manga', 'read_now'],
    ])

    assert.throws(
      () => validateExternalCommitPayload('mal', [{
        category: 'anime',
        title: 'Berserk',
        label: 'read_now',
      }]),
      error => error.statusCode === 400 && error.code === 'VALIDATION_ERROR',
    )
  })

  test('accepts Goodreads book records with book labels', () => {
    const result = validateExternalCommitPayload('goodreads', [{
      category: 'books',
      title: 'Dune - Frank Herbert (1965)',
      label: 'read',
      score: 4.5,
    }])
    assert.deepStrictEqual(result.map(record => [record.category, record.label, record.score]), [
      ['books', 'read', 4.5],
    ])

    assert.throws(
      () => validateExternalCommitPayload('goodreads', [{
        category: 'books',
        title: 'Dune - Frank Herbert (1965)',
        label: 'watched',
      }]),
      error => error.statusCode === 400 && error.code === 'VALIDATION_ERROR',
    )
  })

  test('accepts StoryGraph book records with book labels', () => {
    const result = validateExternalCommitPayload('storygraph', [{
      category: 'books',
      title: 'Dune - Frank Herbert',
      label: 'read',
      score: 4.5,
    }])
    assert.deepStrictEqual(result.map(record => [record.category, record.label, record.score]), [
      ['books', 'read', 4.5],
    ])

    assert.throws(
      () => validateExternalCommitPayload('storygraph', [{
        category: 'books',
        title: 'Dune - Frank Herbert',
        label: 'watched',
      }]),
      error => error.statusCode === 400 && error.code === 'VALIDATION_ERROR',
    )
  })

  test('accepts Spotify music records with music labels', () => {
    const result = validateExternalCommitPayload('spotify', [{
      category: 'music',
      title: 'One More Time - Daft Punk',
      label: 'on_repeat',
      liked: true,
    }])
    assert.deepStrictEqual(result.map(record => [record.category, record.label, record.liked]), [
      ['music', 'on_repeat', true],
    ])

    assert.throws(
      () => validateExternalCommitPayload('spotify', [{
        category: 'music',
        title: 'One More Time - Daft Punk',
        label: 'watched',
      }]),
      error => error.statusCode === 400 && error.code === 'VALIDATION_ERROR',
    )
  })

  test('accepts Apple Music records with music labels', () => {
    const result = validateExternalCommitPayload('apple_music', [{
      category: 'music',
      title: 'One More Time - Daft Punk (2001)',
      label: 'on_repeat',
      score: 5,
      liked: true,
    }])
    assert.deepStrictEqual(result.map(record => [record.category, record.label, record.score, record.liked]), [
      ['music', 'on_repeat', 5, true],
    ])

    assert.throws(
      () => validateExternalCommitPayload('apple_music', [{
        category: 'music',
        title: 'One More Time - Daft Punk (2001)',
        label: 'completed',
      }]),
      error => error.statusCode === 400 && error.code === 'VALIDATION_ERROR',
    )
  })

  test('enforces the record count limit', () => {
    const many = Array.from({ length: MAX_EXTERNAL_RECORDS + 1 }, (_, index) => ({
      ...valid,
      title: `Film ${index}`,
    }))
    assert.throws(
      () => validateExternalCommitPayload('letterboxd', many),
      error => error.statusCode === 400 && error.code === 'VALIDATION_ERROR',
    )
  })
})

describe('insertRecords', () => {
  test('chunks values into multiple inserts', async () => {
    const batches = []
    const executor = {
      insert() {
        return {
          async values(rows) {
            batches.push(rows)
          },
        }
      },
    }
    const rows = Array.from({ length: 5 }, (_, index) => ({ title: `R${index}` }))
    const count = await insertRecords(rows, executor, 2)

    assert.strictEqual(count, 5)
    assert.deepStrictEqual(batches.map(batch => batch.length), [2, 2, 1])
  })

  test('does nothing for empty input', async () => {
    assert.strictEqual(await insertRecords([], null), 0)
  })
})
