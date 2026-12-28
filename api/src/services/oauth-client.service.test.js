import {
  clearCimdCache,
  isAllowedRedirectUri,
  isPrivateAddress,
  isRedirectUriRegistered,
  OAuthClientError,
  resolveClient,
  validateCimdDocument,
  validateDcrRequest,
} from './oauth-client.service.js'
import {
  describe,
  test,
  beforeEach,
} from 'node:test'
import assert from 'node:assert'

describe('OAuth redirect URI validation', () => {
  test('accepts https and loopback http without fragments', () => {
    assert.strictEqual(isAllowedRedirectUri('https://claude.ai/callback'), true)
    assert.strictEqual(isAllowedRedirectUri('https://example.com:8443/oauth/cb?x=1'), true)
    assert.strictEqual(isAllowedRedirectUri('http://localhost:3000/cb'), true)
    assert.strictEqual(isAllowedRedirectUri('http://127.0.0.1:8080/cb'), true)
    assert.strictEqual(isAllowedRedirectUri('http://[::1]:8080/cb'), true)
  })

  test('rejects unsafe schemes, fragments and non-loopback http', () => {
    assert.strictEqual(isAllowedRedirectUri('javascript:alert(1)'), false)
    assert.strictEqual(isAllowedRedirectUri('data:text/html,hi'), false)
    assert.strictEqual(isAllowedRedirectUri('http://example.com/cb'), false)
    assert.strictEqual(isAllowedRedirectUri('https://example.com/cb#frag'), false)
    assert.strictEqual(isAllowedRedirectUri('https://example.com/cb#'), false)
    assert.strictEqual(isAllowedRedirectUri('not a url'), false)
    assert.strictEqual(isAllowedRedirectUri(''), false)
    assert.strictEqual(isAllowedRedirectUri(null), false)
  })

  test('matches loopback redirect URIs regardless of port (RFC 8252)', () => {
    const registered = ['http://127.0.0.1/callback', 'http://localhost/callback']
    assert.strictEqual(isRedirectUriRegistered('http://127.0.0.1:37041/callback', registered), true)
    assert.strictEqual(isRedirectUriRegistered('http://localhost:5173/callback', registered), true)
    assert.strictEqual(isRedirectUriRegistered('http://127.0.0.1/callback', registered), true)
    assert.strictEqual(isRedirectUriRegistered('http://127.0.0.1:37041/other', registered), false)
    assert.strictEqual(isRedirectUriRegistered('http://localhost:37041/callback', registered), true)
    assert.strictEqual(isRedirectUriRegistered('http://127.0.0.1:37041/callback?x=1', registered), false)
    assert.strictEqual(
      isRedirectUriRegistered('https://client.example.com:8443/callback', ['https://client.example.com/callback']),
      false,
    )
  })
})

describe('SSRF address checks', () => {
  test('blocks private, loopback, link-local and metadata addresses', () => {
    for (const address of [
      '127.0.0.1',
      '10.1.2.3',
      '172.16.0.1',
      '172.31.255.255',
      '192.168.0.1',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
      '::1',
      '::',
      'fc00::1',
      'fd12:3456::1',
      'fe80::1',
      'ff02::1',
      '::ffff:127.0.0.1',
      '::ffff:169.254.169.254',
    ]) {
      assert.strictEqual(isPrivateAddress(address), true, `${address} should be blocked`)
    }
  })

  test('allows public addresses', () => {
    for (const address of [
      '8.8.8.8',
      '1.1.1.1',
      '172.32.0.1',
      '2606:4700:4700::1111',
      '::ffff:8.8.8.8',
    ]) {
      assert.strictEqual(isPrivateAddress(address), false, `${address} should be allowed`)
    }
  })
})

describe('CIMD client metadata validation', () => {
  const clientId = 'https://client.example.com/oauth/client.json'

  test('accepts a valid metadata document', () => {
    const client = validateCimdDocument({
      client_id: clientId,
      client_name: 'Test Client',
      redirect_uris: ['https://client.example.com/callback'],
    }, clientId)
    assert.strictEqual(client.clientId, clientId)
    assert.strictEqual(client.name, 'Test Client')
    assert.strictEqual(client.source, 'cimd')
    assert.deepStrictEqual(client.redirectUris, ['https://client.example.com/callback'])
  })

  test('rejects mismatched client_id and bad redirect URIs', () => {
    assert.throws(
      () => validateCimdDocument({
        client_id: 'https://client.example.com/other.json',
        client_name: 'Test',
        redirect_uris: ['https://client.example.com/cb'],
      }, clientId),
      OAuthClientError,
    )
    assert.throws(
      () => validateCimdDocument({
        client_id: clientId,
        client_name: 'Test',
        redirect_uris: ['javascript:alert(1)'],
      }, clientId),
      OAuthClientError,
    )
    assert.throws(
      () => validateCimdDocument({
        client_id: clientId,
        client_name: '',
        redirect_uris: ['https://client.example.com/cb'],
      }, clientId),
      OAuthClientError,
    )
  })
})

describe('resolveClient SSRF protection', () => {
  beforeEach(() => {
    clearCimdCache()
  })

  test('rejects private and non-https client metadata URLs without fetching', async () => {
    for (const url of [
      'https://127.0.0.1/client.json',
      'https://169.254.169.254/latest/meta-data',
      'https://[::1]/client.json',
      'https://localhost/client.json',
      'http://client.example.com/client.json',
      'https://client.example.com/',
      'not-a-url',
    ]) {
      await assert.rejects(
        () => resolveClient(url),
        (error) => error instanceof OAuthClientError && error.error === 'invalid_client',
        `should reject ${url}`,
      )
    }
  })
})

describe('DCR validation', () => {
  test('accepts a public client and normalizes defaults', () => {
    const result = validateDcrRequest({
      client_name: 'Cursor',
      redirect_uris: ['http://localhost:3000/callback'],
    })
    assert.strictEqual(result.tokenEndpointAuthMethod, 'none')
    assert.deepStrictEqual(result.grantTypes, ['authorization_code', 'refresh_token'])
    assert.deepStrictEqual(result.responseTypes, ['code'])
    assert.strictEqual(result.applicationType, 'web')
  })

  test('rejects confidential clients and bad redirect URIs', () => {
    assert.throws(
      () => validateDcrRequest({
        client_name: 'Bad',
        redirect_uris: ['https://example.com/cb'],
        token_endpoint_auth_method: 'client_secret_basic',
      }),
      OAuthClientError,
    )
    assert.throws(
      () => validateDcrRequest({
        client_name: 'Bad',
        redirect_uris: ['javascript:alert(1)'],
      }),
      OAuthClientError,
    )
    assert.throws(
      () => validateDcrRequest({
        client_name: '',
        redirect_uris: ['https://example.com/cb'],
      }),
      OAuthClientError,
    )
  })
})
