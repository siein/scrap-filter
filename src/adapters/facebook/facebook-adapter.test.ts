import { beforeEach, describe, expect, it } from 'vitest'
import { createFacebookAdapter, HIDDEN_ATTR } from './facebook-adapter'

// SYNTHETIC markup. Structure rules (no role=feed, comments carry an aria-label) were confirmed on
// the live site; the post-body markup was not observable, so verify with docs/VERIFY_LIVE.md.
const FEED = `
<div>
  <div id="cell1"><div role="article" id="p1">
    <h3><a href="/rustlang">Rust Lang</a></h3>
    <a href="/rustlang/posts/123456">1h</a>
    <div data-ad-rendering-role="story_message"><div dir="auto">Learn rust programming today</div></div>
    <div role="article" aria-label="Comment by Someone" id="comment"><div dir="auto">nice post</div></div>
  </div></div>
  <div id="cell2"><div role="article" id="p2">
    <h3><a href="/pranks">Prank Daily</a></h3>
    <div data-ad-rendering-role="story_message"><div dir="auto">Epic prank compilation</div></div>
  </div></div>
  <div id="cell3"><div role="article" id="p3"><span></span></div></div>
</div>`

describe('facebook adapter', () => {
  const adapter = createFacebookAdapter()
  beforeEach(() => {
    document.body.innerHTML = FEED
  })

  it('matches facebook.com only', () => {
    expect(adapter.matches(new URL('https://www.facebook.com/'))).toBe(true)
    expect(adapter.matches(new URL('https://www.example.com/'))).toBe(false)
  })

  it('scans posts, ignoring comments and replies, with no feed container needed', () => {
    const ids = adapter.scan(document).map((e) => e.id)
    expect(ids).toEqual(['p1', 'p2', 'p3'])
  })

  it('extracts text, author, and a permalink id', () => {
    const meta = adapter.extractMetadata(document.getElementById('p1')!)
    expect(meta).toMatchObject({
      id: '123456',
      platform: 'facebook',
      title: 'Learn rust programming today',
      author: 'Rust Lang',
      kind: 'post',
    })
  })

  it('derives a stable fallback id when there is no permalink', () => {
    const a = adapter.extractMetadata(document.getElementById('p2')!)
    const b = adapter.extractMetadata(document.getElementById('p2')!)
    expect(a?.id).toMatch(/^h-/)
    expect(a?.id).toBe(b?.id)
  })

  it('returns null for a loading skeleton', () => {
    expect(adapter.extractMetadata(document.getElementById('p3')!)).toBeNull()
  })

  it('marks reels', () => {
    document.body.innerHTML = `<div><div><div role="article" id="c">
      <h3><a href="/p">Page</a></h3><a href="/reel/998877">r</a>
      <div data-ad-rendering-role="story_message">funny clip</div></div></div></div>`
    expect(adapter.extractMetadata(document.getElementById('c')!)).toMatchObject({
      id: '998877',
      kind: 'reel',
    })
  })

  it('hides and restores reversibly, touching only what it hid', () => {
    const el = document.getElementById('p1')!
    adapter.hidePost(el)
    expect(el.style.display).toBe('none')
    expect(el.hasAttribute(HIDDEN_ATTR)).toBe(true)
    adapter.restorePost(el)
    expect(el.style.display).toBe('')

    const other = document.getElementById('p2')!
    other.style.display = 'flex'
    adapter.restorePost(other)
    expect(other.style.display).toBe('flex')
  })
})
