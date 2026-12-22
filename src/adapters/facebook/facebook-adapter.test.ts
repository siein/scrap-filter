import { beforeEach, describe, expect, it } from 'vitest'
import { createFacebookAdapter, HIDDEN_ATTR } from './facebook-adapter'

// SYNTHETIC markup modelled on Facebook's stable hooks (role="feed"/"article"). It is NOT a
// capture of the live site: verify against the real feed using docs/VERIFY_LIVE.md.
const FEED = `
<div role="feed">
  <div id="cell1"><div role="article">
    <h3><a href="/rustlang">Rust Lang</a></h3>
    <a href="/rustlang/posts/123456">1h</a>
    <div data-ad-rendering-role="story_message"><div dir="auto">Learn rust programming today</div></div>
    <div role="article" id="comment"><div dir="auto">nice post</div></div>
  </div></div>
  <div id="cell2"><div role="article">
    <h3><a href="/pranks">Prank Daily</a></h3>
    <div data-ad-rendering-role="story_message"><div dir="auto">Epic prank compilation</div></div>
  </div></div>
  <div id="cell3"><div role="article"><span></span></div></div>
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

  it('scans top-level posts as feed cells, ignoring nested comments', () => {
    const ids = adapter.scan(document).map((e) => e.id)
    expect(ids).toEqual(['cell1', 'cell2', 'cell3'])
  })

  it('extracts text, author, and a permalink id', () => {
    const meta = adapter.extractMetadata(document.getElementById('cell1')!)
    expect(meta).toMatchObject({
      id: '123456',
      platform: 'facebook',
      title: 'Learn rust programming today',
      author: 'Rust Lang',
      kind: 'post',
    })
  })

  it('derives a stable fallback id when there is no permalink', () => {
    const a = adapter.extractMetadata(document.getElementById('cell2')!)
    const b = adapter.extractMetadata(document.getElementById('cell2')!)
    expect(a?.id).toMatch(/^h-/)
    expect(a?.id).toBe(b?.id)
  })

  it('returns null for a loading skeleton', () => {
    expect(adapter.extractMetadata(document.getElementById('cell3')!)).toBeNull()
  })

  it('marks reels', () => {
    document.body.innerHTML = `<div role="feed"><div id="c"><div role="article">
      <h3><a href="/p">Page</a></h3><a href="/reel/998877">r</a>
      <div data-ad-rendering-role="story_message">funny clip</div></div></div></div>`
    expect(adapter.extractMetadata(document.getElementById('c')!)).toMatchObject({
      id: '998877',
      kind: 'reel',
    })
  })

  it('hides and restores reversibly, touching only what it hid', () => {
    const el = document.getElementById('cell1')!
    adapter.hidePost(el)
    expect(el.style.display).toBe('none')
    expect(el.hasAttribute(HIDDEN_ATTR)).toBe(true)
    adapter.restorePost(el)
    expect(el.style.display).toBe('')

    const other = document.getElementById('cell2')!
    other.style.display = 'flex'
    adapter.restorePost(other)
    expect(other.style.display).toBe('flex')
  })
})
