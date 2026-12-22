import { describe, expect, it } from 'vitest'
import { DEFAULT_PROFILE, parseProfile, parseProfileStrict } from './profile-schema'

describe('parseProfile', () => {
  it('returns defaults for garbage', () => {
    expect(parseProfile(undefined)).toBe(DEFAULT_PROFILE)
    expect(parseProfile({ enabled: 'yes' })).toBe(DEFAULT_PROFILE)
  })

  it('accepts a valid profile', () => {
    const p = { ...DEFAULT_PROFILE, interests: ['rust'] }
    expect(parseProfile(p)).toEqual(p)
  })

  it('rejects overlong keywords', () => {
    expect(parseProfile({ ...DEFAULT_PROFILE, interests: ['x'.repeat(101)] })).toBe(DEFAULT_PROFILE)
  })
})

describe('parseProfileStrict', () => {
  it('throws on invalid input so the UI can show an error', () => {
    expect(() => parseProfileStrict({ nope: true })).toThrow()
  })
})
