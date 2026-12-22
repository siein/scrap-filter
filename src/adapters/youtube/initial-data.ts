/**
 * Parser for YouTube's `ytInitialData` blob.
 *
 * YouTube's internal JSON changes without notice, so this is deliberately tolerant:
 * it walks the whole tree and collects anything that looks like a video, instead of
 * following a fixed path. Anything it cannot read is skipped (the DOM fallback in
 * youtube-adapter.ts covers those items).
 */

export interface YouTubeVideoInfo {
  readonly videoId: string
  readonly title: string
  readonly author?: string
  readonly description?: string
  readonly isShort: boolean
}

type Json = unknown
type Obj = Record<string, Json>

const isObj = (v: Json): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Read YouTube's text shapes: { simpleText }, { runs: [{ text }] }, { content }. */
function text(v: Json): string | undefined {
  if (typeof v === 'string') return v
  if (!isObj(v)) return undefined
  if (typeof v.simpleText === 'string') return v.simpleText
  if (typeof v.content === 'string') return v.content
  if (Array.isArray(v.runs)) {
    const joined = v.runs
      .map((r) => (isObj(r) && typeof r.text === 'string' ? r.text : ''))
      .join('')
    return joined || undefined
  }
  return undefined
}

function fromVideoRenderer(o: Obj, isShort: boolean): YouTubeVideoInfo | null {
  const videoId = typeof o.videoId === 'string' ? o.videoId : undefined
  const title = text(o.title) ?? text(o.headline)
  if (!videoId || !title) return null
  return {
    videoId,
    title,
    author: text(o.ownerText) ?? text(o.longBylineText) ?? text(o.shortBylineText),
    description: text(o.descriptionSnippet),
    isShort,
  }
}

function fromShortsLockup(o: Obj): YouTubeVideoInfo | null {
  const tap = o.onTap
  const cmd = isObj(tap) && isObj(tap.innertubeCommand) ? tap.innertubeCommand : undefined
  const reel = cmd && isObj(cmd.reelWatchEndpoint) ? cmd.reelWatchEndpoint : undefined
  const videoId = reel && typeof reel.videoId === 'string' ? reel.videoId : undefined
  const overlay = isObj(o.overlayMetadata) ? o.overlayMetadata : undefined
  const title = overlay ? text(overlay.primaryText) : undefined
  return videoId && title ? { videoId, title, isShort: true } : null
}

function fromLockup(o: Obj): YouTubeVideoInfo | null {
  if (o.contentType !== 'LOCKUP_CONTENT_TYPE_VIDEO') return null
  const videoId = typeof o.contentId === 'string' ? o.contentId : undefined
  const meta =
    isObj(o.metadata) && isObj(o.metadata.lockupMetadataViewModel)
      ? o.metadata.lockupMetadataViewModel
      : undefined
  const title = meta ? text(meta.title) : undefined
  return videoId && title ? { videoId, title, isShort: false } : null
}

/** Hard ceiling on nodes visited: ytInitialData is page-controlled, so never trust its size. */
const MAX_NODES = 200_000

/** Walk the tree and return every video found, de-duplicated by id (first wins). */
export function collectVideos(data: Json): YouTubeVideoInfo[] {
  const found = new Map<string, YouTubeVideoInfo>()
  const add = (v: YouTubeVideoInfo | null) => {
    if (v && !found.has(v.videoId)) found.set(v.videoId, v)
  }

  const visited = new WeakSet<object>() // makes cyclic / shared-reference data safe
  const stack: object[] = typeof data === 'object' && data !== null ? [data] : []
  let budget = MAX_NODES

  while (stack.length > 0 && budget-- > 0) {
    const node = stack.pop()!
    if (visited.has(node)) continue
    visited.add(node)

    if (Array.isArray(node)) {
      for (const child of node) if (typeof child === 'object' && child !== null) stack.push(child)
      continue
    }

    for (const [key, value] of Object.entries(node)) {
      if (typeof value !== 'object' || value === null) continue // primitives: nothing to walk
      if (isObj(value)) {
        if (
          key === 'videoRenderer' ||
          key === 'gridVideoRenderer' ||
          key === 'compactVideoRenderer'
        ) {
          add(fromVideoRenderer(value, false))
        } else if (key === 'reelItemRenderer') {
          add(fromVideoRenderer(value, true))
        } else if (key === 'shortsLockupViewModel') {
          add(fromShortsLockup(value))
        } else if (key === 'lockupViewModel') {
          add(fromLockup(value))
        }
      }
      stack.push(value)
    }
  }
  return [...found.values()]
}
