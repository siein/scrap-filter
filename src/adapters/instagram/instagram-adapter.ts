import type { PlatformAdapter, PostMetadata } from '~types'
import { hashString } from '~lib/hash'

/**
 * Instagram feed adapter. Client-side hiding only: no automated likes, follows or posting.
 *
 * Instagram's class names are obfuscated, so this relies on semantic structure: <article> for
 * posts, a header link for the author, and /p/<code>/ or /reel/<code>/ permalinks.
 * All selectors live in SELECTORS so a DOM change means a one-file fix.
 *
 * STATUS: checked against the live logged-in home feed (Dec 2026): posts are <article> in <main>,
 * the author is the first /username/ profile link (there is no <header>), and permalinks are
 * /p/<code>/. Instagram changes its markup often; see docs/VERIFY_LIVE.md.
 */
export const SELECTORS = {
  post: 'main article, article',
  /** Profile links look like /username/ (verified on the live feed; there is no <header>). */
  link: 'a[href]',
  permalink: 'a[href*="/p/"], a[href*="/reel/"]',
  /** Caption and comment text spans. */
  text: 'h1, span[dir="auto"]',
} as const

export const HIDDEN_ATTR = 'data-sf-hidden'

const MAX_TEXT = 1500
const PROFILE_HREF = /^\/([A-Za-z0-9._]+)\/$/
const RESERVED = new Set(['explore', 'reels', 'direct', 'accounts', 'stories', 'p', 'reel'])

/** First link that points at a user profile, e.g. /username/. */
function findAuthor(el: HTMLElement): string | undefined {
  for (const a of el.querySelectorAll<HTMLAnchorElement>(SELECTORS.link)) {
    const m = PROFILE_HREF.exec(a.getAttribute('href') ?? '')
    const name = a.textContent?.trim()
    if (m && !RESERVED.has(m[1] as string) && name) return name.slice(0, 200)
  }
  return undefined
}

function postIdFromHref(href: string): { id: string; reel: boolean } | null {
  const m = /\/(p|reel)\/([\w-]+)/.exec(href)
  return m ? { id: m[2] as string, reel: m[1] === 'reel' } : null
}

export function createInstagramAdapter(): PlatformAdapter {
  return {
    platform: 'instagram',

    matches: (url) => url.hostname === 'www.instagram.com' || url.hostname === 'instagram.com',

    scan(root) {
      return [...root.querySelectorAll<HTMLElement>(SELECTORS.post)]
    },

    extractMetadata(el): PostMetadata | null {
      const author = findAuthor(el)

      const text = [...el.querySelectorAll<HTMLElement>(SELECTORS.text)]
        .map((n) => n.textContent?.trim() ?? '')
        .filter((t) => t && t !== author)
        .join('\n')
        .slice(0, MAX_TEXT)

      // Still a loading skeleton: retry on the next scan.
      if (!text && !author) return null

      const href = el.querySelector<HTMLAnchorElement>(SELECTORS.permalink)?.getAttribute('href')
      const parsed = href ? postIdFromHref(href) : null
      const id = parsed?.id ?? `h-${hashString(`${author ?? ''}|${text.slice(0, 200)}`)}`

      return {
        id,
        platform: 'instagram',
        title: text || author || '',
        author,
        kind: parsed?.reel ? 'reel' : 'post',
      }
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
