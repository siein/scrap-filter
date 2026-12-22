import type { PlatformAdapter, PostMetadata } from '~types'
import { hashString } from '~lib/hash'

/**
 * Facebook feed adapter. Client-side hiding only: no automated likes, follows or posting.
 *
 * Facebook uses obfuscated, frequently rotated class names, so this relies on stable hooks:
 * role="feed", role="article", and link/aria patterns. All selectors live in SELECTORS so a DOM
 * change means a one-file fix.
 *
 * STATUS: logic is covered by tests on synthetic markup. It still needs verification against the
 * live, logged-in site (see docs/VERIFY_LIVE.md); Facebook changes its markup often.
 */
export const SELECTORS = {
  feed: '[role="feed"]',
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

/** A post's article is nested inside the feed; comments are articles nested inside a post. */
function isTopLevelPost(article: HTMLElement): boolean {
  return article.parentElement?.closest(SELECTORS.article) == null
}

/** The element to hide: the feed's direct child that contains the article (no empty gap). */
function outerCell(article: HTMLElement): HTMLElement {
  const feed = article.closest<HTMLElement>(SELECTORS.feed)
  let node: HTMLElement = article
  while (feed && node.parentElement && node.parentElement !== feed) node = node.parentElement
  return feed ? node : article
}

export function createFacebookAdapter(): PlatformAdapter {
  return {
    platform: 'facebook',

    matches: (url) => url.hostname === 'www.facebook.com' || url.hostname === 'facebook.com',

    scan(root) {
      const cells = new Set<HTMLElement>()
      root.querySelectorAll<HTMLElement>(`${SELECTORS.feed} ${SELECTORS.article}`).forEach((a) => {
        if (isTopLevelPost(a)) cells.add(outerCell(a))
      })
      return [...cells]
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
