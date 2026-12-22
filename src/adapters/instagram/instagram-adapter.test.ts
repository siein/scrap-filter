import { beforeEach, describe, expect, it } from 'vitest'
import { createInstagramAdapter, HIDDEN_ATTR } from './instagram-adapter'

// SYNTHETIC markup. The structure (main > article, first /username/ link as author, /p/<code>/
// permalinks, no <header>) was confirmed on the live feed; see docs/VERIFY_LIVE.md.
const FEED = `
<main>
  <article id="a1">
    <div><a href="/rustacean/">rustacean</a></div>
    <a href="/p/CxAbC123/">post</a>
    <h1>Learning rust programming</h1>
    <span dir="auto">great crate</span>
  </article>
  <article id="a2">
    <div><a href="/prankster/">prankster</a></div>
    <a href="/reel/Rl99/">reel</a>
    <span dir="auto">prank time</span>
  </article>
  <article id="a3"><div></div></article>
</main>`

describe('instagram adapter', () => {
  const adapter = createInstagramAdapter()
  beforeEach(() => {
    document.body.innerHTML = FEED
  })

  it('matches instagram.com only', () => {
    expect(adapter.matches(new URL('https://www.instagram.com/'))).toBe(true)
    expect(adapter.matches(new URL('https://www.example.com/'))).toBe(false)
  })

  it('scans every article once', () => {
    expect(adapter.scan(document).map((e) => e.id)).toEqual(['a1', 'a2', 'a3'])
  })

  it('extracts caption, author and permalink id', () => {
    expect(adapter.extractMetadata(document.getElementById('a1')!)).toMatchObject({
      id: 'CxAbC123',
      platform: 'instagram',
      author: 'rustacean',
      kind: 'post',
    })
    expect(adapter.extractMetadata(document.getElementById('a1')!)?.title).toContain(
      'Learning rust programming',
    )
  })

  it('marks reels', () => {
    expect(adapter.extractMetadata(document.getElementById('a2')!)).toMatchObject({
      id: 'Rl99',
      kind: 'reel',
    })
  })

  it('ignores non-profile links such as /explore/ when finding the author', () => {
    document.body.innerHTML =
      '<main><article id="x"><a href="/explore/">Explore</a><a href="/realuser/">realuser</a><span dir="auto">hi</span></article></main>'
    expect(adapter.extractMetadata(document.getElementById('x')!)?.author).toBe('realuser')
  })

  it('returns null for a loading skeleton', () => {
    expect(adapter.extractMetadata(document.getElementById('a3')!)).toBeNull()
  })

  it('hides and restores reversibly, touching only what it hid', () => {
    const el = document.getElementById('a1')!
    adapter.hidePost(el)
    expect(el.style.display).toBe('none')
    expect(el.hasAttribute(HIDDEN_ATTR)).toBe(true)
    adapter.restorePost(el)
    expect(el.style.display).toBe('')

    const other = document.getElementById('a2')!
    other.style.display = 'grid'
    adapter.restorePost(other)
    expect(other.style.display).toBe('grid')
  })
})
