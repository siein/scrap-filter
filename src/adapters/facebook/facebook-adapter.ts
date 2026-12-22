import type { PlatformAdapter } from '~types'

/**
 * ============================================================================
 *  CONTRIBUTE HERE: Facebook adapter (label: platform:facebook, good-first-issue)
 * ============================================================================
 *
 * Status: STUB. It matches nothing and hides nothing, and is not wired to a content script.
 *
 * To finish it you need to:
 *  1. scan():            find feed posts. Facebook uses obfuscated class names, so prefer
 *                        stable hooks: role="feed" > [role="article"], aria-* attributes.
 *  2. extractMetadata(): return { id, platform: 'facebook', title, author, kind } from the
 *                        post text, author link and (for reels) the reel link.
 *                        Return null while a post is still a loading skeleton.
 *  3. hidePost()/restorePost(): reversible; mirror the YouTube adapter. The feed is
 *                        virtualised, so hide the outermost article wrapper.
 *  4. Add tests with a saved HTML fixture in tests/fixtures/facebook/.
 *  5. Add src/contents/facebook.ts (copy src/contents/youtube.ts) and add
 *     "https://www.facebook.com/*" to manifest.host_permissions in package.json.
 *
 * Full checklist: ARCHITECTURE.md -> "Implementing a new adapter".
 * Rules: client-side hide/filter ONLY. No automated likes, follows, posting or clicking.
 */
export function createFacebookAdapter(): PlatformAdapter {
  return {
    platform: 'facebook',
    // TODO(contribute): return true for www.facebook.com once scan() is implemented.
    matches: () => false,
    // TODO(contribute): implement.
    scan: () => [],
    // TODO(contribute): implement.
    extractMetadata: () => null,
    // TODO(contribute): implement.
    hidePost: () => undefined,
    // TODO(contribute): implement.
    restorePost: () => undefined,
  }
}
