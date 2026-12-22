import type { ButtonSpot, PlatformAdapter, PostMetadata } from '~types'
import { hashString } from '~lib/hash'
import { findSingleVideoItems, longestText, videoBox } from '~lib/reels'
import { instagramUsername, makeSource } from '~lib/sources'

/**
 * Instagram adapter: feed posts and the Reels viewer. Client-side hiding only: no automated
 * likes, follows or posting.
 *
 * Checked against the live logged-in site (Dec 2026):
 *  - posts: <article> in <main>; the author is the first /username/ link (there is no <header>);
 *    permalinks are /p/<code>/.
 *  - reels (/reels/...): no <article>; each reel is the highest ancestor of a single <video>; the
 *    author is a /username/reels/ link and the caption is the longest dir="auto" text.
 * Instagram changes its markup often; see docs/VERIFY_LIVE.md.
 */
export const SELECTORS = {
  post: 'main article, article',
  link: 'a[href]',
  permalink: 'a[href*="/p/"], a[href*="/reel/"]',
  text: 'h1, span[dir="auto"]',
} as const

export const HIDDEN_ATTR = 'data-sf-hidden'
const MAX_TEXT = 1500
const REEL_PATH = /^\/(?:reel|reels)(?:\/|$)/

function postIdFromHref(href: string): { id: string; reel: boolean } | null {
  const m = /\/(p|reel)\/([\w-]+)/.exec(href)
  return m ? { id: m[2] as string, reel: m[1] === 'reel' } : null
}

/** First link that points at a user profile (/user/ or /user/reels/) and has text. */
function findAuthor(el: HTMLElement): { name: string; username: string } | null {
  for (const a of el.querySelectorAll<HTMLAnchorElement>(SELECTORS.link)) {
    const username = instagramUsername(a.getAttribute('href') ?? '')
    const name = a.textContent?.trim()
    if (username && name) return { name: name.slice(0, 200), username }
  }
  return null
}

export function createInstagramAdapter(
  getPath: () => string = () => window.location.pathname,
): PlatformAdapter {
  const isReelItem = (el: HTMLElement) => el.tagName !== 'ARTICLE' && !!el.querySelector('video')

  return {
    platform: 'instagram',

    matches: (url) => url.hostname === 'www.instagram.com' || url.hostname === 'instagram.com',

    scan(root) {
      const posts = [...root.querySelectorAll<HTMLElement>(SELECTORS.post)]
      const reels = REEL_PATH.test(getPath()) ? findSingleVideoItems(root, 'article') : []
      return [...posts, ...reels]
    },

    extractMetadata(el): PostMetadata | null {
      const author = findAuthor(el)

      if (isReelItem(el)) {
        const caption = longestText(el, author?.name).slice(0, MAX_TEXT)
        if (!author && !caption) return null
        return {
          id: `r-${hashString(`${author?.username ?? ''}|${caption.slice(0, 200)}`)}`,
          platform: 'instagram',
          title: caption || author?.name || '',
          author: author?.name,
          source: makeSource('instagram', author?.username ?? null, author?.name),
          kind: 'reel',
        }
      }

      const text = [...el.querySelectorAll<HTMLElement>(SELECTORS.text)]
        .map((n) => n.textContent?.trim() ?? '')
        .filter((t) => t && t !== author?.name)
        .join('\n')
        .slice(0, MAX_TEXT)

      // Still a loading skeleton: retry on the next scan.
      if (!text && !author) return null

      const href = el.querySelector<HTMLAnchorElement>(SELECTORS.permalink)?.getAttribute('href')
      const parsed = href ? postIdFromHref(href) : null
      const id = parsed?.id ?? `h-${hashString(`${author?.name ?? ''}|${text.slice(0, 200)}`)}`

      return {
        id,
        platform: 'instagram',
        title: text || author?.name || '',
        author: author?.name,
        source: makeSource('instagram', author?.username ?? null, author?.name),
        kind: parsed?.reel ? 'reel' : 'post',
      }
    },

    buttonSpot(el): ButtonSpot | null {
      if (!isReelItem(el)) return null
      const box = videoBox(el)
      return box ? { target: box, side: 'left', top: 10, offset: 10, viewer: true } : null
    },

    hidePost(el) {
      el.setAttribute(HIDDEN_ATTR, '1')
      el.style.setProperty('display', 'none', 'important')
    },

    restorePost(el) {
      if (!el.hasAttribute(HIDDEN_ATTR)) return
      el.removeAttribute(HIDDEN_ATTR)
      el.style.removeProperty('display')
    },
  }
}
