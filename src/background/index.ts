import browser from 'webextension-polyfill'
import { classify } from '~lib/classifier/keyword-classifier'
import { messageSchema } from '~lib/messages'
import { loadProfile } from '~lib/storage/profile-storage'
import type { ClassifyResponse } from '~types'

/**
 * MV3 service workers are killed when idle, so this file keeps NO module-level state:
 * the profile is read from storage on every request (storage reads are cheap and cached
 * by the browser). All classification logic lives in ~lib/classifier so it is unit-testable.
 */
async function handleMessage(
  raw: unknown,
  sender: browser.Runtime.MessageSender,
): Promise<ClassifyResponse> {
  // Only accept messages from our own extension contexts.
  if (sender.id !== browser.runtime.id) return { ok: false, error: 'forbidden' }

  const parsed = messageSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: 'invalid message' }

  try {
    const profile = await loadProfile()
    return { ok: true, result: classify(parsed.data.post, profile) }
  } catch (err) {
    console.error('[scrap-filter] classification failed', err)
    return { ok: false, error: 'internal error' }
  }
}

browser.runtime.onMessage.addListener(handleMessage)
