import { beforeEach, describe, expect, it } from 'vitest'
import { HIDDEN_ATTR, createYouTubeAdapter, videoIdFromHref } from './youtube-adapter'

const FIXTURE = `
<div id="grid">
  <ytd-rich-item-renderer id="cell1">
    <ytd-video-renderer>
      <a href="/watch?v=aaa111"><span id="video-title">Learn Rust fast</span></a>
      <ytd-channel-name><a>Ferris</a></ytd-channel-name>
    </ytd-video-renderer>
  </ytd-rich-item-renderer>
  <ytd-reel-item-renderer id="reel1">
    <a href="/shorts/bbb22222"><h3>Prank gone wrong</h3></a>
  </ytd-reel-item-renderer>
  <ytd-video-renderer id="loading"><a href="/watch?v=ccc333"></a></ytd-video-renderer>
</div>`

describe('videoIdFromHref', () => {
  it('handles watch and shorts urls', () => {
    expect(videoIdFromHref('/watch?v=abc123&t=5')).toBe('abc123')
    expect(videoIdFromHref('/shorts/xyz98765')).toBe('xyz98765')
    expect(videoIdFromHref('/@channel')).toBeNull()
  })
})

describe('youtube adapter', () => {
  beforeEach(() => {
    document.body.innerHTML = FIXTURE
  })

  it('matches youtube hosts only', () => {
    const a = createYouTubeAdapter()
    expect(a.matches(new URL('https://www.youtube.com/'))).toBe(true)
    expect(a.matches(new URL('https://example.com/'))).toBe(false)
  })

  it('scan returns outer cells without duplicates', () => {
    const ids = createYouTubeAdapter()
      .scan(document)
      .map((e) => e.id)
    expect(ids).toEqual(['cell1', 'reel1', 'loading'])
  })

  it('extracts metadata from the DOM when ytInitialData has nothing', () => {
    const a = createYouTubeAdapter()
    const [cell, reel] = a.scan(document)
    expect(a.extractMetadata(cell!)).toMatchObject({
      id: 'aaa111',
      title: 'Learn Rust fast',
      author: 'Ferris',
      kind: 'video',
    })
    expect(a.extractMetadata(reel!)).toMatchObject({ id: 'bbb22222', kind: 'short' })
  })

  it('returns null for items that have not rendered a title yet', () => {
    const a = createYouTubeAdapter()
    expect(a.extractMetadata(document.getElementById('loading')!)).toBeNull()
  })

  it('prefers ytInitialData info when available', () => {
    const a = createYouTubeAdapter((id) =>
      id === 'aaa111'
        ? { videoId: id, title: 'From JSON', description: 'd', isShort: false }
        : undefined,
    )
    expect(a.extractMetadata(document.getElementById('cell1')!)).toMatchObject({
      title: 'From JSON',
      description: 'd',
    })
  })

  it('hides and restores reversibly', () => {
    const a = createYouTubeAdapter()
    const el = document.getElementById('cell1')!
    a.hidePost(el)
    expect(el.getAttribute(HIDDEN_ATTR)).toBe('1')
    expect(el.style.display).toBe('none')
    a.restorePost(el)
    expect(el.hasAttribute(HIDDEN_ATTR)).toBe(false)
    expect(el.style.display).toBe('')
  })

  it('fills in the channel from the DOM when ytInitialData carries no author', () => {
    const a = createYouTubeAdapter((id) => ({ videoId: id, title: 'From JSON', isShort: false }))
    expect(a.extractMetadata(document.getElementById('cell1')!)).toMatchObject({
      title: 'From JSON',
      author: 'Ferris',
    })
  })

  it('does not strip an inline display it never set', () => {
    const a = createYouTubeAdapter()
    const el = document.getElementById('cell1')!
    el.style.display = 'flex'
    a.restorePost(el)
    expect(el.style.display).toBe('flex')
  })
})

describe('youtube channel source', () => {
  it('derives a stable channel identity from the channel link', () => {
    document.body.innerHTML = `<ytd-video-renderer id="v">
      <a href="/watch?v=aaa111"><span id="video-title">Learn Rust</span></a>
      <ytd-channel-name><a href="/@FerrisTV">Ferris TV</a></ytd-channel-name></ytd-video-renderer>`
    const a = createYouTubeAdapter()
    expect(a.extractMetadata(document.getElementById('v')!)?.source).toEqual({
      id: 'youtube:@ferristv',
      name: 'Ferris TV',
    })
  })

  it('also attaches it when the richer ytInitialData is used', () => {
    document.body.innerHTML = `<ytd-video-renderer id="v"><a href="/watch?v=aaa111"></a>
      <ytd-channel-name><a href="/channel/UCabc123">Chan</a></ytd-channel-name></ytd-video-renderer>`
    const a = createYouTubeAdapter(() => ({
      videoId: 'aaa111',
      title: 'From JSON',
      isShort: false,
    }))
    expect(a.extractMetadata(document.getElementById('v')!)?.source?.id).toBe('youtube:ucabc123')
  })

  it('has no source when the item exposes no channel link', () => {
    document.body.innerHTML = `<ytd-video-renderer id="v"><a href="/watch?v=aaa111"><span id="video-title">T</span></a></ytd-video-renderer>`
    expect(
      createYouTubeAdapter().extractMetadata(document.getElementById('v')!)?.source,
    ).toBeUndefined()
  })
})
