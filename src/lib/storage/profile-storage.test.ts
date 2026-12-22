import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_PROFILE } from './profile-schema'

type Listener = (changes: Record<string, { newValue?: unknown }>, area: string) => void

const get = vi.fn()
const set = vi.fn()
const addListener = vi.fn<(l: Listener) => void>()
const removeListener = vi.fn()

vi.mock('webextension-polyfill', () => ({
  default: {
    storage: { sync: { get, set }, onChanged: { addListener, removeListener } },
  },
}))

const { MAX_PROFILE_BYTES, loadProfile, onProfileChange, saveProfile } =
  await import('./profile-storage')

describe('profile storage', () => {
  beforeEach(() => {
    get.mockReset()
    set.mockReset()
    addListener.mockReset()
    removeListener.mockReset()
  })

  it('loads defaults when nothing is stored', async () => {
    get.mockResolvedValue({})
    await expect(loadProfile()).resolves.toEqual(DEFAULT_PROFILE)
  })

  it('loads a stored profile', async () => {
    const stored = { ...DEFAULT_PROFILE, interests: ['rust'] }
    get.mockResolvedValue({ interestProfile: stored })
    await expect(loadProfile()).resolves.toEqual(stored)
  })

  it('falls back to defaults when stored data is corrupt', async () => {
    get.mockResolvedValue({ interestProfile: { enabled: 'maybe' } })
    await expect(loadProfile()).resolves.toEqual(DEFAULT_PROFILE)
  })

  it('saves under a single key', async () => {
    const profile = { ...DEFAULT_PROFILE, blocked: ['spam'] }
    await saveProfile(profile)
    expect(set).toHaveBeenCalledWith({ interestProfile: profile })
  })

  it('notifies only for sync-area changes to our key, and can unsubscribe', () => {
    const cb = vi.fn()
    const off = onProfileChange(cb)
    const listener = addListener.mock.calls[0]![0]

    listener({ somethingElse: { newValue: 1 } }, 'sync')
    listener({ interestProfile: { newValue: DEFAULT_PROFILE } }, 'local')
    expect(cb).not.toHaveBeenCalled()

    const next = { ...DEFAULT_PROFILE, interests: ['go'] }
    listener({ interestProfile: { newValue: next } }, 'sync')
    expect(cb).toHaveBeenCalledWith(next)

    off()
    expect(removeListener).toHaveBeenCalledWith(listener)
  })

  it('refuses to save an invalid profile instead of silently replacing it with defaults', async () => {
    const tooMany = {
      ...DEFAULT_PROFILE,
      interests: Array.from({ length: 501 }, (_, i) => `k${i}`),
    }
    await expect(saveProfile(tooMany)).rejects.toThrow()
    expect(set).not.toHaveBeenCalled()
  })

  it('refuses a profile larger than the sync item quota', async () => {
    const big = {
      ...DEFAULT_PROFILE,
      interests: Array.from({ length: 200 }, (_, i) => `${i}-`.padEnd(90, 'x')),
    }
    expect(JSON.stringify(big).length).toBeGreaterThan(MAX_PROFILE_BYTES)
    await expect(saveProfile(big)).rejects.toThrow(/too many keywords/i)
    expect(set).not.toHaveBeenCalled()
  })
})
