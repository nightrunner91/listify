import {
  describe, test
} from 'node:test'
import assert from 'node:assert'
import {
  contrastTextColor,
  normalizeShareColor,
  renderProfileShareImage,
} from './share-image.service.js'

describe('profile share image', () => {
  test('normalizes profile colours and picks readable text', () => {
    assert.strictEqual(normalizeShareColor('#0ac0c0'), '#0AC0C0')
    assert.strictEqual(normalizeShareColor('fff'), '#FFFFFF')
    assert.strictEqual(normalizeShareColor('url(#bad)'), '#0AC0C0')
    assert.strictEqual(normalizeShareColor(undefined), '#0AC0C0')
    assert.strictEqual(contrastTextColor('#0AC0C0'), '#000000')
    assert.strictEqual(contrastTextColor('#1B2A41'), '#FFFFFF')
  })

  test('renders a deterministic 1200x630 PNG card', () => {
    const user = {
      id: '00000000-0000-0000-0000-000000000001',
      username: 'Nikita',
      handle: 'nightrunner',
      backgroundColor: '#0AC0C0',
      avatarStyle: 'thumbs',
      avatarSeed: 'abc123',
      avatarOptions: { flip: false, rotate: 0, scale: 100 },
    }
    const first = renderProfileShareImage(user)
    const second = renderProfileShareImage({ ...user })
    assert.deepStrictEqual(first.png.subarray(0, 8), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    assert.strictEqual(first.png.readUInt32BE(16), 1200)
    assert.strictEqual(first.png.readUInt32BE(20), 630)
    assert.strictEqual(first.png.length, second.png.length)
    assert.strictEqual(first.etag, second.etag)

    const recoloured = renderProfileShareImage({ ...user, backgroundColor: '#1B2A41' })
    assert.notStrictEqual(recoloured.etag, first.etag)
  })
})
