import type { ButtonSpot, PlatformAdapter, PostMetadata } from '~types'
import { hashString } from '~lib/hash'
import { findSingleVideoItems, longestText, videoBox } from '~lib/reels'
import { facebookProfileRef, makeSource } from '~lib/sources'

/**
 * Facebook adapter: feed posts and the Reels viewer. Client-side hiding only: no automated
 * likes, follows or posting.
 *
 * Facebook uses obfuscated, frequently rotated class names, so this relies on structure:
 *  - posts: role="article" WITHOUT an aria-label (comments/replies carry one, e.g. "Comment by ...")
 *    and there is no role="feed" container.
 *  - reels (/reel/...): no articles; each reel is the highest ancestor of a single <video>, and it
 *    contains the author's profile link and the caption.
 * Checked against the live site (Dec 2026). Post-body markup was not observable (the feed only
 * showed loading placeholders), so post text/author selectors are still unverified.
 * Facebook changes its markup often; see docs/VERIFY_LIVE.md.
 */
export const SELECTORS = {
  article: '[role="article"]',
  message:
    '[data-ad-rendering-role="story_message"], [data-ad-comet-preview="message"], [data-ad-preview="message"]',
  author: '[data-ad-rendering-role="profile_name"] a, h2 a, h3 a, h4 a',
  permalink:
    'a[href*="/posts/"], a[href*="/permalink"], a[href*="story_fbid"], a[href*="/videos/"], a[href*="/reel/"], a[href*="/watch/"]',
} as const

export const HIDDEN_ATTR = 'data-sf-hidden'
const MAX_TEXT = 1500
const REEL_PATH = /^\/(?:reel|reels)(?:\/|$)/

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

/** Posts are articles with no aria-label and not nested in another article. */
function isPost(article: HTMLElement): boolean {
  return (
    !article.hasAttribute('aria-label') && article.parentElement?.closest(SELECTORS.article) == null
  )
}

/** First link that points at a profile/page and has visible text (the author's name). */
function findAuthorLink(el: HTMLElement): { name: string; ref: string } | null {
  for (const a of el.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    const ref = facebookProfileRef(a.getAttribute('href') ?? '')
    const name = a.textContent?.trim()
    if (ref && name) return { name: name.slice(0, 200), ref }
  }
  return null
}

export function createFacebookAdapter(
  getPath: () => string = () => window.location.pathname,
): PlatformAdapter {
  const isReelItem = (el: HTMLElement) =>
    !el.matches(SELECTORS.article) && !!el.querySelector('video')

  return {
    platform: 'facebook',

    matches: (url) => url.hostname === 'www.facebook.com' || url.hostname === 'facebook.com',

    scan(root) {
      const posts = [...root.querySelectorAll<HTMLElement>(SELECTORS.article)].filter(isPost)
      const reels = REEL_PATH.test(getPath()) ? findSingleVideoItems(root, SELECTORS.article) : []
      return [...posts, ...reels]
    },

    extractMetadata(el): PostMetadata | null {
      if (isReelItem(el)) {
        const author = findAuthorLink(el)
        const text = longestText(el, author?.name).slice(0, MAX_TEXT)
        if (!author && !text) return null
        return {
          id: `r-${hashString(`${author?.ref ?? ''}|${text.slice(0, 200)}`)}`,
          platform: 'facebook',
          title: text || author?.name || '',
          author: author?.name,
          source: makeSource('facebook', author?.ref ?? null, author?.name),
          kind: 'reel',
        }
      }

      const article = el.matches(SELECTORS.article)
        ? el
        : el.querySelector<HTMLElement>(SELECTORS.article)
      if (!article) return null

      const text = (
        article.querySelector(SELECTORS.message)?.textContent ??
        // Fallback: any substantial auto-direction text block that is not the header.
        longestText(article)
      )
        .trim()
        .slice(0, MAX_TEXT)

      const authorEl = article.querySelector<HTMLAnchorElement>(SELECTORS.author)
      const author = authorEl?.textContent?.trim().slice(0, 200) || undefined
      const authorRef = authorEl ? facebookProfileRef(authorEl.getAttribute('href') ?? '') : null

      // Still a loading skeleton: nothing to classify yet, try again on the next scan.
      if (!text && !author) return null

      const href = article
        .querySelector<HTMLAnchorElement>(SELECTORS.permalink)
        ?.getAttribute('href')
      const id =
        (href && postIdFromHref(href)) || `h-${hashString(`${author ?? ''}|${text.slice(0, 200)}`)}`

      return {
        id,
        platform: 'facebook',
        // Posts have no title; the body is what the user's keywords should match.
        title: text || author || '',
        author,
        source: makeSource('facebook', authorRef, author),
        kind: href && /\/reel\//.test(href) ? 'reel' : 'post',
      }
    },

    buttonSpot(el): ButtonSpot | null {
      if (!isReelItem(el)) return null
      const box = videoBox(el)
      // The viewer's own mute button is top-left, so sit just to its right.
      return box ? { target: box, side: 'left', top: 10, offset: 64, viewer: true } : null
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
