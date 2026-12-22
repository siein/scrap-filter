import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

beforeEach(() => {
  vi.useFakeTimers()
  vi.resetModules()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('loadMore', () => {
  it('nudges the scroll when little content is left below', async () => {
    const { loadMore } = await import('./load-more')
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined)
    const onScroll = vi.fn()
    window.addEventListener('scroll', onScroll)
    loadMore(null)
    vi.advanceTimersByTime(400)
    expect(scrollBy).toHaveBeenCalledTimes(2)
    expect(onScroll).toHaveBeenCalled()
  })

  it('does nothing when plenty of content is already below', async () => {
    const { loadMore } = await import('./load-more')
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined)
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(100000)
    loadMore(null)
    vi.advanceTimersByTime(400)
    expect(scrollBy).not.toHaveBeenCalled()
  })

  it('is rate limited', async () => {
    const { loadMore } = await import('./load-more')
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined)
    for (let i = 0; i < 20; i++) loadMore(null)
    vi.advanceTimersByTime(400)
    expect(scrollBy).toHaveBeenCalledTimes(12) // 6 allowed x 2 nudges
  })

  it('in a reel viewer, moves to the next visible reel after the current one is hidden', async () => {
    const { loadMore } = await import('./load-more')
    document.body.innerHTML = '<div><div id="a"></div><div id="b"></div><div id="c"></div></div>'
    const [a, b, c] = ['a', 'b', 'c'].map((i) => document.getElementById(i)!)
    a!.style.display = 'none'
    b!.style.display = 'none'
    c!.scrollIntoView = vi.fn()
    loadMore(a!, true)
    vi.advanceTimersByTime(400)
    expect(c!.scrollIntoView).toHaveBeenCalled()
  })

  it('in a reel viewer, stays put if the reel was not actually hidden', async () => {
    const { loadMore } = await import('./load-more')
    document.body.innerHTML = '<div><div id="a"></div><div id="b"></div></div>'
    const b = document.getElementById('b')!
    b.scrollIntoView = vi.fn()
    loadMore(document.getElementById('a'), true)
    vi.advanceTimersByTime(400)
    expect(b.scrollIntoView).not.toHaveBeenCalled()
  })
})
