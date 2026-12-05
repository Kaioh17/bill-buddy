import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  api,
  confirmSubscription,
  getSubscriptions,
  linkSandboxBank,
  login,
  needsSetup,
  saveAssumed,
  session,
  tokenExpiry,
} from './api'

const jwt = (exp: number) => `x.${btoa(JSON.stringify({ exp })).replace(/=/g, '')}.y`
const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers })

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  session.end()
})
afterEach(() => fetchMock.mockReset())

describe('api client', () => {
  it('logs in with a form-encoded body and stores the token', async () => {
    fetchMock.mockResolvedValue(reply(200, { access_token: 'tok', token_type: 'bearer', expires_in: 900 }))
    await login('a@b.co', 'pw')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/auth\/login$/)
    expect(init.body.toString()).toBe('username=a%40b.co&password=pw')
    expect(session.get()).toBe('tok')
  })

  it('swaps in the renewed token and sends the current one', async () => {
    session.start('old')
    fetchMock.mockResolvedValue(reply(200, {}, { 'X-Access-Token': 'new' }))
    await api('/health/me')
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer old')
    expect(session.get()).toBe('new')
  })

  it('does not revive a session that ended while the request was in flight', async () => {
    session.start('old')
    fetchMock.mockImplementation(async () => {
      session.end()
      return reply(200, {}, { 'X-Access-Token': 'new' })
    })
    await api('/health/me')
    expect(session.get()).toBeNull()
  })

  it('treats a 401 with a token as an expired session', async () => {
    session.start('old')
    fetchMock.mockResolvedValue(reply(401, { error: { code: 'token_expired', message: 'Session expired' } }))
    await expect(api('/health/me')).rejects.toMatchObject({ status: 401, code: 'token_expired' })
    expect(session.get()).toBeNull()
    expect(session.wasExpired()).toBe(true)
  })

  it('treats a 401 without a token as a plain failed login', async () => {
    fetchMock.mockResolvedValue(reply(401, { error: { code: 'invalid_credentials', message: 'Invalid email or password' } }))
    await expect(login('a@b.co', 'bad')).rejects.toThrow('Invalid email or password')
    expect(session.wasExpired()).toBe(false)
  })

  it('maps validation details to fields, and unkeyed ones to the message', async () => {
    fetchMock.mockResolvedValue(
      reply(422, {
        error: {
          code: 'validation_error',
          message: 'Invalid request',
          details: [
            { field: 'password', message: 'too short' },
            { field: '', message: 'Passwords do not match' },
          ],
        },
      }),
    )
    const err = (await api('/auth/signup', { json: {} }).catch((e) => e)) as ApiError
    expect(err).toBeInstanceOf(ApiError)
    expect(err.fields).toEqual({ password: 'too short' })
    expect(err.message).toBe('Passwords do not match')
  })

  it('reports an unreachable server', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'))
    await expect(api('/health/')).rejects.toMatchObject({ code: 'network_error' })
  })

  it('reads the expiry from a token', () => {
    expect(tokenExpiry(jwt(1_700_000_000))).toBe(1_700_000_000_000)
    expect(tokenExpiry('garbage')).toBe(0)
  })
})

describe('subscription calls', () => {
  beforeEach(() => session.start('tok'))

  it('accepts a 204 with no body', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    await expect(confirmSubscription('abc')).resolves.toBeUndefined()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/subscriptions\/abc\/confirm$/)
    expect(init.method).toBe('POST')
  })

  it('unwraps the list envelope', async () => {
    fetchMock.mockResolvedValue(reply(200, { meta: { count: 1 }, data: [{ id: 'a', name: 'Netflix' }] }))
    expect(await getSubscriptions()).toEqual([{ id: 'a', name: 'Netflix' }])
  })

  it('saves the assumed list as a PUT with the ids', async () => {
    fetchMock.mockResolvedValue(reply(200, { data: { catalog_entry_ids: ['x'] } }))
    await saveAssumed(['x'])
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/assumed$/)
    expect(init.method).toBe('PUT')
    expect(JSON.parse(init.body)).toEqual({ catalog_entry_ids: ['x'] })
  })

  it('keeps syncing the sandbox bank until a subscription is detected', async () => {
    vi.useFakeTimers()
    const subs = (...labels: string[]) => reply(200, { data: labels.map((label) => ({ label })) })
    fetchMock
      .mockResolvedValueOnce(reply(201, { data: { id: 'acct-1' } }))
      .mockResolvedValueOnce(reply(200, { data: {} }))
      .mockResolvedValueOnce(subs('manual'))
      .mockResolvedValueOnce(reply(200, { data: {} }))
      .mockResolvedValueOnce(subs('manual', 'actual'))
    const done = linkSandboxBank()
    await vi.runAllTimersAsync()
    await done
    vi.useRealTimers()
    expect(fetchMock.mock.calls.map(([url]) => url.replace(/^.*(?=\/(plaid|accounts|subscriptions))/, ''))).toEqual([
      '/plaid/sandbox-link',
      '/accounts/acct-1/sync',
      '/subscriptions',
      '/accounts/acct-1/sync',
      '/subscriptions',
    ])
  })

  it.each([
    ['a new user', [], [], true],
    ['a bank that never synced', [{ last_sync_at: null }], [], true],
    ['a synced bank', [{ last_sync_at: '2026-01-01' }], [], false],
    ['a manual subscription only', [], [{ label: 'manual' }], false],
  ])('knows whether setup is needed: %s', async (_, accounts, subs, expected) => {
    fetchMock.mockImplementation(async (url: string) => reply(200, { data: url.endsWith('/accounts') ? accounts : subs }))
    expect(await needsSetup()).toBe(expected)
  })
})

