import { describe, expect, it } from 'vitest'
import type { PlatformAdapter } from '~types'
import { createFacebookAdapter } from './facebook/facebook-adapter'
import { createInstagramAdapter } from './instagram/instagram-adapter'

/**
 * Guards the contributor entry points: until an adapter is implemented it must be
 * completely inert (never match a page, never hide anything). When you implement one,
 * delete its entry here and add real tests next to the adapter instead.
 */
describe.each<[string, PlatformAdapter]>([
  ['facebook', createFacebookAdapter()],
  ['instagram', createInstagramAdapter()],
])('%s stub adapter', (platform, adapter) => {
  it('identifies its platform', () => {
    expect(adapter.platform).toBe(platform)
  })

  it('is inert', () => {
    const el = document.createElement('div')
    expect(adapter.matches(new URL(`https://www.${platform}.com/`))).toBe(false)
    expect(adapter.scan(document)).toEqual([])
    expect(adapter.extractMetadata(el)).toBeNull()
    adapter.hidePost(el)
    expect(el.style.display).toBe('')
    expect(() => adapter.restorePost(el)).not.toThrow()
  })
})
