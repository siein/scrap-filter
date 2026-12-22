import type { PlatformAdapter, PostMetadata } from '~types'
import { hashString } from '~lib/hash'

/**
 * Facebook feed adapter. Client-side hiding only: no automated likes, follows or posting.
 *
 * Facebook uses obfuscated, frequently rotated class names, so this relies on stable hooks:
 * role="feed", role="article", and link/aria patterns. All selectors live in SELECTORS so a DOM
 * change means a one-file fix.
 *
 * STATUS: checked against the live logged-in home page (Dec 2026): there is NO role="feed"
 * container, posts are role="article" elements without an aria-label, and comments/replies are
 * role="article" elements WITH an aria-label ("Comment by..."). Post-body markup could not be seen
 * (the feed only showed loading placeholders), so text/author selectors are still unverified.
 * Facebook changes its markup often; see docs/VERIFY_LIVE.md.
 */
export const SELECTORS = {
  article: '[role="article"]',
  /** Post body text (several historical hooks, newest first). */
  message:
    '[data-ad-rendering-role="story_message"], [data-ad-comet-preview="message"], [data-ad-preview="message"]',
  /** Author name link. */
  author: '[data-ad-rendering-role="profile_name"] a, h2 a, h3 a, h4 a',
  permalink:
    'a[href*="/posts/"], a[href*="/permalink"], a[href*="story_fbid"], a[href*="/videos/"], a[href*="/reel/"], a[href*="/watch/"]',
} as const

export const HIDDEN_ATTR = 'data-sf-hidden'

const MAX_TEXT = 1500

function postIdFromHref(href: string): string | null {
  try {
    const url = new URL(href, 'https://www.facebook.com')
    const fromQuery = url.searchParams.get('story_fbid') ?? url.searchParams.get('v')
    if (fromQuery) return fromQuery
    return /\/(?:posts|videos|reel)\/([\w.-]+)/.exec(url.pathname)?.[1] ?? null
  } catch {
    return null
  }
}

/**
 * Posts are articles with no aria-label and not nested in another article. Comments and replies
 * are articles too, but carry an aria-label ("Comment by ..."); that is locale-independent.
 */
function isPost(article: HTMLElement): boolean {
  return (
    !article.hasAttribute('aria-label') && article.parentElement?.closest(SELECTORS.article) == null
  )
}

export function createFacebookAdapter(): PlatformAdapter {
  return {
    platform: 'facebook',

    matches: (url) => url.hostname === 'www.facebook.com' || url.hostname === 'facebook.com',

    scan(root) {
      // Hide the article itself: walking up to a wrapper risks hiding containers that later
      // posts load into, since the real page has no feed container to stop at.
      return [...root.querySelectorAll<HTMLElement>(SELECTORS.article)].filter(isPost)
    },

    extractMetadata(el): PostMetadata | null {
      const article = el.matches(SELECTORS.article)
        ? el
        : el.querySelector<HTMLElement>(SELECTORS.article)
      if (!article) return null

      const text = (
        article.querySelector(SELECTORS.message)?.textContent ??
        // Fallback: any substantial auto-direction text block that is not the header.
        [...article.querySelectorAll<HTMLElement>('div[dir="auto"]')]
          .map((d) => d.textContent?.trim() ?? '')
          .sort((a, b) => b.length - a.length)[0] ??
        ''
      )
        .trim()
        .slice(0, MAX_TEXT)

      const author =
        article.querySelector(SELECTORS.author)?.textContent?.trim().slice(0, 200) || undefined

      // Still a loading skeleton: nothing to classify yet, try again on the next scan.
      if (!text && !author) return null

      const href = article
        .querySelector<HTMLAnchorElement>(SELECTORS.permalink)
        ?.getAttribute('href')
      const id =
        (href && postIdFromHref(href)) || `h-${hashString(`${author ?? ''}|${text.slice(0, 200)}`)}`
      const isReel = !!href && /\/reel\//.test(href)

      return {
        id,
        platform: 'facebook',
        // Posts have no title; the body is what the user's keywords should match.
        title: text || author || '',
        author,
        kind: isReel ? 'reel' : 'post',
      }
    },

    hidePost(el) {
      el.setAttribute(HIDDEN_ATTR, '1')
      el.style.setProperty('display', 'none', 'important')
    },

    restorePost(el) {
      // Only undo what WE did.
      if (!el.hasAttribute(HIDDEN_ATTR)) return
      el.removeAttribute(HIDDEN_ATTR)
      el.style.removeProperty('display')
    },
  }
}
