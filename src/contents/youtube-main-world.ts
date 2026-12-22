import type { PlasmoCSConfig } from 'plasmo'
import { collectVideos } from '~adapters/youtube/initial-data'

/**
 * Runs in the PAGE's JS world (not the extension's isolated world) because only
 * there is `window.ytInitialData` visible. It does nothing except read public page
 * data and hand a compact list to our isolated content script via postMessage.
 * It never touches extension APIs and never modifies the page.
 *
 * NOTE: this realm is shared with page scripts, so treat it as untrusted. The isolated side
 * validates everything it receives and treats it as a hint only.
 */
export const config: PlasmoCSConfig = {
  matches: ['https://www.youtube.com/*'],
  world: 'MAIN',
  run_at: 'document_start',
}

// Must match youtube.ts (not imported: that file runs in another world).
const DATA_SOURCE = 'scrap-filter:yt-initial-data'
const READY_SOURCE = 'scrap-filter:yt-ready'

function publish(data: unknown): void {
  try {
    const videos = collectVideos(data)
    if (videos.length > 0) {
      window.postMessage({ source: DATA_SOURCE, videos }, window.location.origin)
    }
  } catch {
    // Hostile or malformed page data must never break the page or the extension.
  }
}

function publishInitialData(): void {
  const w = window as unknown as { ytInitialData?: unknown }
  if (w.ytInitialData) publish(w.ytInitialData)
}

publishInitialData()
window.addEventListener('DOMContentLoaded', publishInitialData)

// Handshake: the isolated script loads later (document_idle) and may have missed the messages
// above, so it announces itself and we re-send the current data.
window.addEventListener('message', (e) => {
  if (e.source === window && (e.data as { source?: unknown } | null)?.source === READY_SOURCE) {
    publishInitialData()
  }
})

// SPA navigations deliver fresh data in the event payload.
window.addEventListener('yt-navigate-finish', (e) => {
  const detail = (e as CustomEvent).detail as { response?: { response?: unknown } } | undefined
  publish(detail?.response?.response)
})
