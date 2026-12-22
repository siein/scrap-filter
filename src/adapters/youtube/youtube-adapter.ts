import type { PlatformAdapter, PostMetadata } from '~types'
import type { YouTubeVideoInfo } from './initial-data'
import { makeSource, youtubeChannelRef } from '~lib/sources'

/**
 * All YouTube selectors live here so a DOM change means a one-file fix.
 * Verified against YouTube's desktop search results (Dec 2026). If YouTube changes its DOM,
 * fix the selectors here and refresh the fixture in the tests. See ARCHITECTURE.md.
 */
export const SELECTORS = {
  item: [
    'ytd-rich-item-renderer',
    'ytd-video-renderer',
    'ytd-grid-video-renderer',
    'ytd-compact-video-renderer',
    'ytd-reel-item-renderer',
    'ytm-shorts-lockup-view-model',
    'yt-lockup-view-model',
  ].join(','),
  /** Outer cell to hide, so the grid does not keep an empty slot. */
  outerCell: 'ytd-rich-item-renderer',
  link: 'a[href*="/watch?v="], a[href*="/shorts/"]',
  title: '#video-title, h3, .yt-lockup-metadata-view-model-wiz__title, [title]',
  channelLink:
    'ytd-channel-name a[href], #channel-name a[href], a[href^="/@"], a[href^="/channel/"]',
  channel:
    'ytd-channel-name a, #channel-name a, .yt-content-metadata-view-model-wiz__metadata-text',
} as const

export const HIDDEN_ATTR = 'data-sf-hidden'

export type VideoLookup = (videoId: string) => YouTubeVideoInfo | undefined

export function videoIdFromHref(href: string): string | null {
  try {
    const url = new URL(href, 'https://www.youtube.com')
    const fromWatch = url.pathname === '/watch' ? url.searchParams.get('v') : null
    const fromShorts = /^\/shorts\/([\w-]{5,})/.exec(url.pathname)?.[1] ?? null
    return fromWatch ?? fromShorts
  } catch {
    return null
  }
}

export function createYouTubeAdapter(lookup: VideoLookup = () => undefined): PlatformAdapter {
  return {
    platform: 'youtube',

    matches: (url) => url.hostname === 'www.youtube.com' || url.hostname === 'm.youtube.com',

    scan(root) {
      const cells = new Set<HTMLElement>()
      root.querySelectorAll<HTMLElement>(SELECTORS.item).forEach((el) => {
        cells.add(el.closest<HTMLElement>(SELECTORS.outerCell) ?? el)
      })
      return [...cells]
    },

    extractMetadata(el): PostMetadata | null {
      const href = el.querySelector<HTMLAnchorElement>(SELECTORS.link)?.getAttribute('href')
      const id = href ? videoIdFromHref(href) : null
      if (!id) return null

      const domAuthor = el.querySelector(SELECTORS.channel)?.textContent?.trim() || undefined
      const channelHref = el.querySelector(SELECTORS.channelLink)?.getAttribute('href')
      const source = makeSource(
        'youtube',
        channelHref ? youtubeChannelRef(channelHref) : null,
        domAuthor,
      )

      // Preferred source: ytInitialData (richer: description). Some layouts carry no author
      // there, so fill it from the DOM or blocking a channel name would silently not work.
      const info = lookup(id)
      if (info) {
        return {
          id,
          platform: 'youtube',
          title: info.title,
          author: info.author ?? domAuthor,
          source,
          description: info.description,
          kind: info.isShort ? 'short' : 'video',
        }
      }

      // Fallback: read what is rendered. Items still loading have no title yet -> null (retry later).
      const titleEl = el.querySelector<HTMLElement>(SELECTORS.title)
      const title = (titleEl?.textContent || titleEl?.getAttribute('title') || '').trim()
      if (!title) return null
      return {
        id,
        platform: 'youtube',
        title,
        author: domAuthor,
        source,
        kind: href?.includes('/shorts/') ? 'short' : 'video',
      }
    },

    hidePost(el) {
      el.setAttribute(HIDDEN_ATTR, '1')
      el.style.setProperty('display', 'none', 'important')
    },

    restorePost(el) {
      // Only undo what WE did: never strip an inline display YouTube set itself.
      if (!el.hasAttribute(HIDDEN_ATTR)) return
      el.removeAttribute(HIDDEN_ATTR)
      el.style.removeProperty('display')
    },
  }
}
