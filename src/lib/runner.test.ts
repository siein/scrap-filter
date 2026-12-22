import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startRunner } from './runner'
import { createYouTubeAdapter } from '~adapters/youtube/youtube-adapter'
import type { ClassificationResult, PostMetadata } from '~types'

const item = (id: string, title: string) =>
  `<ytd-video-renderer data-id="${id}"><a href="/watch?v=${id}"><span id="video-title">${title}</span></a></ytd-video-renderer>`

const verdict = (hide: boolean): ClassificationResult => ({
  hide,
  reason: hide ? 'no-interest-match' : 'interest-match',
  matched: [],
})

const flush = () => vi.advanceTimersByTimeAsync(500)

describe('startRunner', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    document.body.innerHTML = item('aaa111', 'Keep me') + item('bbb222', 'Hide me')
  })
  afterEach(() => vi.useRealTimers())

  it('hides items the classifier rejects and keeps the rest', async () => {
    const classify = vi.fn(async (p: PostMetadata) => verdict(p.title === 'Hide me'))
    const runner = startRunner({ adapter: createYouTubeAdapter(), classify })
    await flush()
    const [keep, hide] = document.querySelectorAll<HTMLElement>('ytd-video-renderer')
    expect(keep!.style.display).toBe('')
    expect(hide!.style.display).toBe('none')
    runner.stop()
  })

  it('classifies items added later by the feed', async () => {
    const classify = vi.fn(async () => verdict(true))
    const runner = startRunner({ adapter: createYouTubeAdapter(), classify })
    await flush()
    document.body.insertAdjacentHTML('beforeend', item('ccc333', 'Late arrival'))
    await flush()
    expect(classify).toHaveBeenCalledTimes(3)
    runner.stop()
  })

  it('does not re-classify unchanged items, but does after rescan()', async () => {
    const classify = vi.fn(async () => verdict(false))
    const runner = startRunner({ adapter: createYouTubeAdapter(), classify })
    await flush()
    expect(classify).toHaveBeenCalledTimes(2)
    runner.rescan()
    await flush()
    expect(classify).toHaveBeenCalledTimes(4)
    runner.stop()
  })

  it('fails open: never hides when classification throws', async () => {
    const classify = vi.fn(async () => {
      throw new Error('worker asleep')
    })
    const runner = startRunner({ adapter: createYouTubeAdapter(), classify })
    await flush()
    document.querySelectorAll<HTMLElement>('ytd-video-renderer').forEach((el) => {
      expect(el.style.display).toBe('')
    })
    runner.stop()
  })

  it('restores an item when a later verdict says keep', async () => {
    let hide = true
    const classify = vi.fn(async () => verdict(hide))
    const runner = startRunner({ adapter: createYouTubeAdapter(), classify })
    await flush()
    const el = document.querySelector<HTMLElement>('ytd-video-renderer')!
    expect(el.style.display).toBe('none')
    hide = false
    runner.rescan()
    await flush()
    expect(el.style.display).toBe('')
    runner.stop()
  })

  it('a failed old classification does not discard a newer in-flight one', async () => {
    // Every classify() call is held open so we control the order they settle in.
    const pending: Array<{
      resolve: (r: ClassificationResult) => void
      reject: (e: Error) => void
    }> = []
    const classify = vi.fn(
      () =>
        new Promise<ClassificationResult>((resolve, reject) => {
          pending.push({ resolve, reject })
        }),
    )
    const runner = startRunner({ adapter: createYouTubeAdapter(), classify })
    await flush() // generation 0: calls #0 (item 1) and #1 (item 2) are in flight
    runner.rescan() // generation 1: calls #2 (item 1) and #3 (item 2) are in flight
    await flush()
    expect(pending).toHaveLength(4)

    pending[0]!.reject(new Error('worker asleep')) // OLD request for item 1 fails first...
    await flush()
    pending[2]!.resolve(verdict(true)) // ...then the NEWER request for item 1 says "hide"
    await flush()

    const first = document.querySelector<HTMLElement>('ytd-video-renderer')!
    expect(first.style.display).toBe('none') // the newer verdict must still be applied
    pending[1]!.resolve(verdict(false))
    pending[3]!.resolve(verdict(false))
    runner.stop()
  })

  it('restores an element whose content became unreadable (recycled node)', async () => {
    const classify = vi.fn(async () => verdict(true))
    const runner = startRunner({ adapter: createYouTubeAdapter(), classify })
    await flush()
    const el = document.querySelector<HTMLElement>('ytd-video-renderer')!
    expect(el.style.display).toBe('none')
    el.querySelector('a')!.remove() // node recycled: no id any more
    runner.scan()
    await flush()
    expect(el.style.display).toBe('')
    runner.stop()
  })

  it('scan() processes only new items, rescan() re-classifies everything', async () => {
    const classify = vi.fn(async () => verdict(false))
    const runner = startRunner({ adapter: createYouTubeAdapter(), classify })
    await flush()
    runner.scan()
    await flush()
    expect(classify).toHaveBeenCalledTimes(2) // unchanged
    runner.rescan()
    await flush()
    expect(classify).toHaveBeenCalledTimes(4)
    runner.stop()
  })

  it('still scans under continuous DOM churn (no debounce starvation)', async () => {
    const classify = vi.fn(async () => verdict(false))
    const runner = startRunner({ adapter: createYouTubeAdapter(), classify, debounceMs: 150 })
    await flush()
    classify.mockClear()
    document.body.insertAdjacentHTML('beforeend', item('late1', 'Late one'))
    // Keep mutating every 100ms (< debounce) for 1.2s; a plain debounce would never fire.
    for (let i = 0; i < 12; i++) {
      document.body.appendChild(document.createElement('span'))
      await vi.advanceTimersByTimeAsync(100)
    }
    expect(classify).toHaveBeenCalled()
    runner.stop()
  })

  it('stops itself when the extension context is invalidated', async () => {
    const classify = vi.fn(async () => {
      throw new Error('Extension context invalidated.')
    })
    const runner = startRunner({ adapter: createYouTubeAdapter(), classify })
    await flush()
    const callsAfterFirstRun = classify.mock.calls.length
    document.body.insertAdjacentHTML('beforeend', item('zzz999', 'New'))
    await flush()
    expect(classify.mock.calls.length).toBe(callsAfterFirstRun) // observer disconnected
    runner.stop()
  })
})
