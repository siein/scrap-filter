import browser from 'webextension-polyfill'
import type { ClassificationResult, PostMetadata } from '~types'

/**
 * Posts the user hid by hand with the on-page button. Stored in storage.local (not sync): the list
 * can be long and is device-specific, and sync's 8 KB limit is reserved for keywords.
 */
const KEY = 'manualHidden'
export const MAX_MANUAL = 2000

export const manualKey = (post: Pick<PostMetadata, 'platform' | 'id'>): string =>
  `${post.platform}:${post.id}`

function clean(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : []
}

export async function loadManualHidden(): Promise<string[]> {
  const stored = await browser.storage.local.get(KEY)
  return clean(stored[KEY])
}

async function save(list: string[]): Promise<void> {
  // Newest last; drop the oldest beyond the cap so storage never grows without bound.
  await browser.storage.local.set({ [KEY]: list.slice(-MAX_MANUAL) })
}

export async function addManualHidden(key: string): Promise<void> {
  const list = await loadManualHidden()
  if (!list.includes(key)) await save([...list, key])
}

export async function removeManualHidden(key: string): Promise<void> {
  await save((await loadManualHidden()).filter((k) => k !== key))
}

export async function clearManualHidden(): Promise<void> {
  await browser.storage.local.remove(KEY)
}

export function onManualHiddenChange(cb: (keys: string[]) => void): () => void {
  const listener = (changes: Record<string, browser.Storage.StorageChange>, area: string) => {
    if (area === 'local' && KEY in changes) cb(clean(changes[KEY]?.newValue))
  }
  browser.storage.onChanged.addListener(listener)
  return () => browser.storage.onChanged.removeListener(listener)
}

/**
 * Wrap a classifier so manually hidden posts stay hidden (also after a reload or when the feed
 * recycles the element). A disabled extension still wins: turning it off restores everything.
 */
export function withManualHidden(
  classify: (post: PostMetadata) => Promise<ClassificationResult>,
): (post: PostMetadata) => Promise<ClassificationResult> {
  let keys = new Set<string>()
  const ready = loadManualHidden()
    .then((l) => {
      keys = new Set(l)
    })
    .catch(() => undefined)
  onManualHiddenChange((l) => {
    keys = new Set(l)
  })
  return async (post) => {
    await ready
    const result = await classify(post)
    if (result.reason === 'disabled') return result
    return keys.has(manualKey(post)) ? { hide: true, reason: 'manual', matched: [] } : result
  }
}
