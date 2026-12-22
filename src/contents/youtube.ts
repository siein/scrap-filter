import type { PlasmoCSConfig } from 'plasmo'
import { createYouTubeAdapter } from '~adapters/youtube/youtube-adapter'
import type { YouTubeVideoInfo } from '~adapters/youtube/initial-data'
import { withManualHidden } from '~lib/manual-hidden'
import { requestClassification } from '~lib/messages'
import { startOverlay } from '~lib/overlay'
import { startRunner } from '~lib/runner'
import { onProfileChange } from '~lib/storage/profile-storage'

export const config: PlasmoCSConfig = {
  matches: ['https://www.youtube.com/*'],
  run_at: 'document_idle',
}

// Must match youtube-main-world.ts (not imported: that file runs in another world).
const DATA_SOURCE = 'scrap-filter:yt-initial-data'
const READY_SOURCE = 'scrap-filter:yt-ready'
const MAX_CACHED = 5000
const MAX_PER_MESSAGE = 500

const videos = new Map<string, YouTubeVideoInfo>()

function isVideoInfo(v: unknown): v is YouTubeVideoInfo {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  return (
    typeof o.videoId === 'string' && typeof o.title === 'string' && typeof o.isShort === 'boolean'
  )
}

const adapter = createYouTubeAdapter((id) => videos.get(id))
const runner = startRunner({ adapter, classify: withManualHidden(requestClassification) })
// Top-left: YouTube shows its own watch-later/queue buttons at the top-right of thumbnails.
startOverlay({ adapter, side: 'left', top: 8, offset: 8 })

// Coalesce bursts of bridge messages into one cheap scan (also blunts a flooding page script).
let scanTimer: ReturnType<typeof setTimeout> | undefined
function scheduleScan(): void {
  if (scanTimer !== undefined) return
  scanTimer = setTimeout(() => {
    scanTimer = undefined
    runner.scan()
  }, 100)
}

window.addEventListener('message', (event) => {
  // The page shares this window, so these checks do NOT authenticate the sender: any page script
  // can post this message. Treat the payload as an untrusted HINT (it can only change which of
  // the user's own keywords match), validate shape, and bound the work done.
  if (event.source !== window || event.origin !== window.location.origin) return
  const data = event.data as { source?: unknown; videos?: unknown } | null
  if (data?.source !== DATA_SOURCE || !Array.isArray(data.videos)) return

  let accepted = 0
  for (const v of data.videos.slice(0, MAX_PER_MESSAGE)) {
    if (!isVideoInfo(v)) continue
    if (videos.size >= MAX_CACHED) videos.delete(videos.keys().next().value as string)
    videos.set(v.videoId.slice(0, 64), {
      videoId: v.videoId.slice(0, 64),
      title: v.title.slice(0, 500),
      author: typeof v.author === 'string' ? v.author.slice(0, 200) : undefined,
      description: typeof v.description === 'string' ? v.description.slice(0, 1000) : undefined,
      isShort: v.isShort,
    })
    accepted += 1
  }
  if (accepted > 0) scheduleScan()
})

// Ask the page-world script to (re)send data we may have missed before this script loaded.
window.postMessage({ source: READY_SOURCE }, window.location.origin)

// Only a profile change needs every item re-classified.
onProfileChange(() => runner.rescan())
// YouTube is a SPA: pick up newly rendered items after navigation.
window.addEventListener('yt-navigate-finish', scheduleScan)
