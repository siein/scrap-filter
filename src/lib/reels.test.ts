import { afterEach, describe, expect, it } from 'vitest'
import { findSingleVideoItems, longestText, videoBox } from './reels'

afterEach(() => {
  document.body.innerHTML = ''
})

const list = `<main><div id="list">
  <div id="r1"><div class="wrap"><video></video></div><div dir="auto">short</div><div dir="auto">the real caption</div></div>
  <div id="r2"><div class="wrap"><video></video></div></div>
</div></main>`

describe('reels helpers', () => {
  it('finds each reel as the highest ancestor holding a single video', () => {
    document.body.innerHTML = list
    expect(findSingleVideoItems(document, 'article').map((e) => e.id)).toEqual(['r1', 'r2'])
  })

  it('skips videos that belong to feed posts', () => {
    document.body.innerHTML = `<main><article><div><video></video></div></article><div id="r"><div><video></video></div></div></main>`
    expect(findSingleVideoItems(document, 'article').map((e) => e.id)).toEqual(['r'])
  })

  it('picks the longest caption and the video box', () => {
    document.body.innerHTML = list
    const r1 = document.getElementById('r1')!
    expect(longestText(r1)).toBe('the real caption')
    expect(longestText(r1, 'the real caption')).toBe('short')
    expect(videoBox(r1)?.className).toBe('wrap')
  })
})
