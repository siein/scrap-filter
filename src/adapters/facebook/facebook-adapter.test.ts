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

describe('facebook reels viewer', () => {
  // Shape confirmed on the live viewer: no articles; a list whose children each hold ONE video and
  // contain the author's profile link (/profile.php?id=...) and a caption.
  const REELS = `<main><div id="list">
    <div id="r1"><div class="box"><video></video></div>
      <a href="/profile.php?id=1000123"></a>
      <h3><a href="/profile.php?id=1000123">Cyber Theory</a></h3>
      <div dir="auto">ARTEX explained: the hacking tool</div></div>
    <div id="r2"><div class="box"><video></video></div></div>
  </div></main>`

  it('scans reels only on reel pages', () => {
    document.body.innerHTML = REELS
    expect(
      createFacebookAdapter(() => '/reel/123')
        .scan(document)
        .map((e) => e.id),
    ).toEqual(['r1', 'r2'])
    expect(createFacebookAdapter(() => '/').scan(document)).toEqual([])
  })

  it('extracts author, source and caption, with a stable id', () => {
    document.body.innerHTML = REELS
    const a = createFacebookAdapter(() => '/reel/1')
    const m = a.extractMetadata(document.getElementById('r1')!)
    expect(m).toMatchObject({
      kind: 'reel',
      author: 'Cyber Theory',
      title: 'ARTEX explained: the hacking tool',
      source: { id: 'facebook:id:1000123', name: 'Cyber Theory' },
    })
    expect(a.extractMetadata(document.getElementById('r1')!)?.id).toBe(m?.id)
  })

  it('returns null for a reel that has not rendered its details', () => {
    document.body.innerHTML = REELS
    expect(
      createFacebookAdapter(() => '/reel/1').extractMetadata(document.getElementById('r2')!),
    ).toBeNull()
  })

  it('puts the button on the video box, right of the mute button', () => {
    document.body.innerHTML = REELS
    const spot = createFacebookAdapter(() => '/reel/1').buttonSpot!(document.getElementById('r1')!)
    expect(spot?.target.className).toBe('box')
    expect(spot).toMatchObject({ side: 'left', viewer: true })
  })

  it('gives feed posts a source from the author link', () => {
    document.body.innerHTML = `<div><div role="article" id="p"><h3><a href="/some.page/">Some Page</a></h3>
      <div data-ad-rendering-role="story_message">hello world</div></div></div>`
    const a = createFacebookAdapter(() => '/')
    expect(a.extractMetadata(document.getElementById('p')!)?.source).toEqual({
      id: 'facebook:name:some.page',
      name: 'Some Page',
    })
    expect(a.buttonSpot!(document.getElementById('p')!)).toBeNull()
  })
})
