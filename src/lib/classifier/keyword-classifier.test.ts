import { describe, expect, it } from 'vitest'
import { classify, normalize } from './keyword-classifier'
import type { InterestProfile, PostMetadata } from '~types'

const base: InterestProfile = {
  enabled: true,
  mode: 'allowlist',
  interests: [],
  blocked: [],
  platforms: { youtube: true, facebook: true, instagram: true },
  showButton: true,
  blockedSources: [],
}

const post = (over: Partial<PostMetadata> = {}): PostMetadata => ({
  id: '1',
  platform: 'youtube',
  title: 'Learn TypeScript in 10 minutes',
  kind: 'video',
  ...over,
})

describe('normalize', () => {
  it('lowercases, strips diacritics and collapses whitespace', () => {
    expect(normalize('  Café   TYPEscript ')).toBe('cafe typescript')
  })
})

describe('classify', () => {
  it('never hides when disabled', () => {
    const r = classify(post(), { ...base, enabled: false, interests: ['cooking'] })
    expect(r).toEqual({ hide: false, reason: 'disabled', matched: [] })
  })

  it('never hides when the platform is turned off', () => {
    const profile = {
      ...base,
      interests: ['cooking'],
      platforms: { ...base.platforms, youtube: false },
    }
    expect(classify(post(), profile).hide).toBe(false)
  })

  it('allowlist: hides items with no interest match', () => {
    const r = classify(post(), { ...base, interests: ['cooking'] })
    expect(r).toMatchObject({ hide: true, reason: 'no-interest-match' })
  })

  it('allowlist: keeps items matching an interest', () => {
    const r = classify(post(), { ...base, interests: ['typescript'] })
    expect(r).toEqual({ hide: false, reason: 'interest-match', matched: ['typescript'] })
  })

  it('allowlist with no interests does not hide everything', () => {
    expect(classify(post(), base)).toMatchObject({ hide: false, reason: 'no-rules' })
  })

  it('matches whole words only', () => {
    const r = classify(post({ title: 'Scatter plots' }), { ...base, interests: ['cat'] })
    expect(r.hide).toBe(true)
  })

  it('matches multi-word phrases', () => {
    const r = classify(post({ title: 'Best machine learning course' }), {
      ...base,
      interests: ['machine learning'],
    })
    expect(r.hide).toBe(false)
  })

  it('searches description, author and tags too', () => {
    const r = classify(post({ title: 'x', author: 'Fireship', tags: ['webdev'] }), {
      ...base,
      interests: ['webdev'],
    })
    expect(r.hide).toBe(false)
  })

  it('blocked keywords win over interests', () => {
    const r = classify(post({ title: 'TypeScript prank gone wrong' }), {
      ...base,
      interests: ['typescript'],
      blocked: ['prank'],
    })
    expect(r).toEqual({ hide: true, reason: 'blocked-keyword', matched: ['prank'] })
  })

  it('blocklist mode only hides blocked matches', () => {
    const profile = { ...base, mode: 'blocklist' as const, blocked: ['prank'] }
    expect(classify(post(), profile).hide).toBe(false)
    expect(classify(post({ title: 'Prank video' }), profile).hide).toBe(true)
  })

  it('ignores blank keywords', () => {
    const r = classify(post(), { ...base, interests: ['   ', ''] })
    expect(r.reason).toBe('no-rules')
  })

  it('does not treat regex characters in keywords specially', () => {
    const r = classify(post({ title: 'C++ basics' }), { ...base, interests: ['c++'] })
    expect(r.hide).toBe(false)
  })
})

describe('classify: scripts without word spaces and field boundaries', () => {
  const profile = (interests: string[]): InterestProfile => ({ ...base, interests })

  it('matches CJK keywords as substrings', () => {
    expect(classify(post({ title: '猫の動画まとめ' }), profile(['猫'])).hide).toBe(false)
    expect(classify(post({ title: '音楽番組' }), profile(['音楽'])).hide).toBe(false)
    expect(classify(post({ title: '犬の動画' }), profile(['猫'])).hide).toBe(true)
  })

  it('matches Thai keywords as substrings', () => {
    expect(classify(post({ title: 'วิธีทำอาหารไทย' }), profile(['อาหาร'])).hide).toBe(false)
  })

  it('does not match inside a word that continues with a combining mark', () => {
    // Hindi "भारत" must not match "भारतीय" (the latter continues with extra letters/marks)
    expect(classify(post({ title: 'भारतीय संगीत' }), profile(['भारत'])).hide).toBe(true)
  })

  it('does not let a phrase match across the title/author boundary', () => {
    const p = post({ title: 'learn rust', author: 'Lab TV' })
    expect(classify(p, profile(['rust lab'])).hide).toBe(true)
  })
})

describe('blocked sources', () => {
  const post = {
    id: '1',
    platform: 'youtube' as const,
    title: 'Learn rust',
    author: 'Some Channel',
    source: { id: 'youtube:@some', name: 'Some Channel' },
    kind: 'video' as const,
  }

  it('hides by exact identity even when the title matches an interest', () => {
    const profile = {
      ...base,
      interests: ['rust'],
      blockedSources: [{ id: 'youtube:@some', name: 'Some Channel' }],
    }
    expect(classify(post, profile)).toMatchObject({ hide: true, reason: 'blocked-source' })
  })

  it('does not match a different source or a post without one', () => {
    const profile = { ...base, blockedSources: [{ id: 'youtube:@other', name: 'Other' }] }
    expect(classify(post, profile).hide).toBe(false)
    expect(classify({ ...post, source: undefined }, profile).hide).toBe(false)
  })

  it('is ignored when the extension is disabled', () => {
    const profile = {
      ...base,
      enabled: false,
      blockedSources: [{ id: 'youtube:@some', name: 'Some Channel' }],
    }
    expect(classify(post, profile).reason).toBe('disabled')
  })
})
