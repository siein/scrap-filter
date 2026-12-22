import browser from 'webextension-polyfill'
import type { InterestProfile } from '~types'
import { DEFAULT_PROFILE, parseProfile, parseProfileStrict } from './profile-schema'

const KEY = 'interestProfile'

/**
 * storage.sync allows ~8 KB per item (QUOTA_BYTES_PER_ITEM = 8192, which includes the key).
 * Stay under it so a save fails loudly and early instead of being rejected by the browser.
 */
export const MAX_PROFILE_BYTES = 7000

/** Read the profile from `storage.sync`. Always returns a valid profile. */
export async function loadProfile(): Promise<InterestProfile> {
  const stored = await browser.storage.sync.get(KEY)
  return parseProfile(stored[KEY] ?? DEFAULT_PROFILE)
}

/**
 * Persist a profile. THROWS if it is invalid or too large: never silently replace the user's
 * data with defaults. Callers (the UI) catch and roll back. Nothing here mutates the input.
 */
export async function saveProfile(profile: InterestProfile): Promise<void> {
  const valid = parseProfileStrict(profile)
  const bytes = new TextEncoder().encode(JSON.stringify(valid)).length
  if (bytes > MAX_PROFILE_BYTES) {
    throw new Error('Too many keywords to sync. Remove some and try again.')
  }
  await browser.storage.sync.set({ [KEY]: valid })
}

/** Subscribe to profile changes from any extension context. Returns an unsubscribe fn. */
export function onProfileChange(cb: (profile: InterestProfile) => void): () => void {
  const listener = (changes: Record<string, browser.Storage.StorageChange>, area: string) => {
    if (area === 'sync' && changes[KEY]) cb(parseProfile(changes[KEY].newValue))
  }
  browser.storage.onChanged.addListener(listener)
  return () => browser.storage.onChanged.removeListener(listener)
}
