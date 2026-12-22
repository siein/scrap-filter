import { describe, expect, it } from 'vitest'
import { suggestKeywords } from './keyword-suggestions'

describe('suggestKeywords', () => {
  it('prefers longer, distinctive words and skips stop words', () => {
    const out = suggestKeywords('This is the best video about Kubernetes networking and rust')
    expect(out[0]).toBe('kubernetes')
    expect(out).toContain('networking')
    expect(out).not.toContain('video')
    expect(out).not.toContain('best')
  })

  it('deduplicates, caps the count and ignores numbers', () => {
    const out = suggestKeywords('rust rust rust 12345 golang python typescript javascript', 3)
    expect(out).toHaveLength(3)
    expect(new Set(out).size).toBe(3)
    expect(out).not.toContain('12345')
  })

  it('handles non-latin text and empty input', () => {
    expect(suggestKeywords('')).toEqual([])
    expect(suggestKeywords('تصميم الأنظمة')).toContain('الأنظمة')
  })
})
