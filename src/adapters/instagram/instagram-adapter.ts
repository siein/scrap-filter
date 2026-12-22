import type { PlatformAdapter, PostMetadata } from '~types'
import { hashString } from '~lib/hash'

/**
 * Instagram feed adapter. Client-side hiding only: no automated likes, follows or posting.
 *
 * Instagram's class names are obfuscated, so this relies on semantic structure: <article> for
 * posts, a header link for the author, and /p/<code>/ or /reel/<code>/ permalinks.
 * All selectors live in SELECTORS so a DOM change means a one-file fix.
 *
 * STATUS: logic is covered by tests on synthetic markup. It still needs verification against the
 * live, logged-in site (see docs/VERIFY_LIVE.md); Instagram changes its markup often.
 */
export const SELECTORS = {
  post: 'main article, article',
  author: 'header a[href^="/"]:not([href*="/p/"]):not([href*="/reel/"])',
  permalink: 'a[href*="/p/"], a[href*="/reel/"]',
  /** Caption and comment text spans. */
  text: 'h1, span[dir="auto"]',
} as const

export const HIDDEN_ATTR = 'data-sf-hidden'

const MAX_TEXT = 1500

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
      const author =
        el.querySelector(SELECTORS.author)?.textContent?.trim().slice(0, 200) || undefined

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
