import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_PROFILE } from '~lib/storage/profile-schema'

type Handler = (raw: unknown, sender: { id?: string }) => Promise<unknown>

const get = vi.fn()
const addListener = vi.fn<(h: Handler) => void>()

vi.mock('webextension-polyfill', () => ({
  default: {
    runtime: { id: 'self', onMessage: { addListener } },
    storage: { sync: { get } },
  },
}))

let handle: Handler

beforeAll(async () => {
  await import('./index') // registers the listener as a side effect
  handle = addListener.mock.calls[0]![0]
})

const post = { id: '1', platform: 'youtube', title: 'Learn Rust', kind: 'video' }
const valid = { type: 'classify', post }
const own = { id: 'self' }

describe('background message handler', () => {
  beforeEach(() => {
    get.mockReset()
  })

  it('rejects messages from other extensions', async () => {
    await expect(handle(valid, { id: 'someone-else' })).resolves.toEqual({
      ok: false,
      error: 'forbidden',
    })
    expect(get).not.toHaveBeenCalled()
  })

  it('rejects malformed messages without touching storage', async () => {
    await expect(handle({ type: 'classify', post: { id: 1 } }, own)).resolves.toEqual({
      ok: false,
      error: 'invalid message',
    })
    expect(get).not.toHaveBeenCalled()
  })

  it('classifies using the profile read fresh from storage', async () => {
    get.mockResolvedValue({ interestProfile: { ...DEFAULT_PROFILE, interests: ['cooking'] } })
    await expect(handle(valid, own)).resolves.toMatchObject({
      ok: true,
      result: { hide: true, reason: 'no-interest-match' },
    })
    get.mockResolvedValue({ interestProfile: { ...DEFAULT_PROFILE, interests: ['rust'] } })
    await expect(handle(valid, own)).resolves.toMatchObject({
      ok: true,
      result: { hide: false, reason: 'interest-match' },
    })
  })

  it('returns a generic error (no internals leaked) when storage fails', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    get.mockImplementation(async () => {
      throw new Error('secret internal detail')
    })
    await expect(handle(valid, own)).resolves.toEqual({ ok: false, error: 'internal error' })
    spy.mockRestore()
  })
})
