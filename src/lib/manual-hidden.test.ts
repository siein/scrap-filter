import { beforeEach, describe, expect, it, vi } from 'vitest'

const store: Record<string, unknown> = {}
const listeners: Array<(c: Record<string, { newValue?: unknown }>, a: string) => void> = []
vi.mock('webextension-polyfill', () => ({
  default: {
    storage: {
      local: {
        get: vi.fn(async (k: string) => ({ [k]: store[k] })),
        set: vi.fn(async (o: Record<string, unknown>) => {
          Object.assign(store, o)
        }),
        remove: vi.fn(async (k: string) => {
          delete store[k]
        }),
      },
      onChanged: {
        addListener: (fn: (typeof listeners)[number]) => listeners.push(fn),
        removeListener: vi.fn(),
      },
    },
  },
}))

import {
  MAX_MANUAL,
  addManualHidden,
  clearManualHidden,
  loadManualHidden,
  manualKey,
  removeManualHidden,
  withManualHidden,
} from './manual-hidden'
import type { ClassificationResult, PostMetadata } from '~types'

const post: PostMetadata = { id: 'x1', platform: 'facebook', title: 't', kind: 'post' }
const show: ClassificationResult = { hide: false, reason: 'no-rules', matched: [] }

beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k]
  listeners.length = 0
})

describe('manual hidden store', () => {
  it('adds without duplicates, removes and clears', async () => {
    await addManualHidden('a')
    await addManualHidden('a')
    await addManualHidden('b')
    expect(await loadManualHidden()).toEqual(['a', 'b'])
    await removeManualHidden('a')
    expect(await loadManualHidden()).toEqual(['b'])
    await clearManualHidden()
    expect(await loadManualHidden()).toEqual([])
  })

  it('tolerates corrupt stored data', async () => {
    store.manualHidden = { not: 'an array' }
    expect(await loadManualHidden()).toEqual([])
    store.manualHidden = ['ok', 5, null]
    expect(await loadManualHidden()).toEqual(['ok'])
  })

  it('caps the list, dropping the oldest', async () => {
    store.manualHidden = Array.from({ length: MAX_MANUAL }, (_, i) => `k${i}`)
    await addManualHidden('newest')
    const list = await loadManualHidden()
    expect(list).toHaveLength(MAX_MANUAL)
    expect(list.at(-1)).toBe('newest')
    expect(list).not.toContain('k0')
  })
})

describe('withManualHidden', () => {
  it('hides a manually hidden post and leaves others to the classifier', async () => {
    store.manualHidden = [manualKey(post)]
    const classify = withManualHidden(async () => show)
    expect(await classify(post)).toMatchObject({ hide: true, reason: 'manual' })
    expect(await classify({ ...post, id: 'other' })).toEqual(show)
  })

  it('does not hide anything when the extension is disabled', async () => {
    store.manualHidden = [manualKey(post)]
    const off: ClassificationResult = { hide: false, reason: 'disabled', matched: [] }
    expect(await withManualHidden(async () => off)(post)).toEqual(off)
  })

  it('picks up changes from storage', async () => {
    const classify = withManualHidden(async () => show)
    expect((await classify(post)).hide).toBe(false)
    listeners[0]?.({ manualHidden: { newValue: [manualKey(post)] } }, 'local')
    expect((await classify(post)).hide).toBe(true)
  })
})
