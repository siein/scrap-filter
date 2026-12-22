import type { PlatformAdapter } from '~types'

/**
 * ============================================================================
 *  CONTRIBUTE HERE: Instagram adapter (label: platform:instagram, good-first-issue)
 * ============================================================================
 *
 * Status: STUB. It matches nothing and hides nothing, and is not wired to a content script.
 *
 * To finish it you need to:
 *  1. scan():            find feed posts (`article` elements in the home feed) and Reels
 *                        (links containing "/reel/"). Class names are obfuscated; use
 *                        semantic tags and href patterns instead.
 *  2. extractMetadata(): return { id, platform: 'instagram', title (caption), author, kind }.
 *                        The id can come from the /p/<id>/ or /reel/<id>/ permalink.
 *                        Return null while the post is still a skeleton.
 *  3. hidePost()/restorePost(): reversible; hide the outermost wrapper so the feed has no gaps.
 *  4. Add tests with a saved HTML fixture in tests/fixtures/instagram/.
 *  5. Add src/contents/instagram.ts (copy src/contents/youtube.ts) and add
 *     "https://www.instagram.com/*" to manifest.host_permissions in package.json.
 *
 * Full checklist: ARCHITECTURE.md -> "Implementing a new adapter".
 * Rules: client-side hide/filter ONLY. No automated likes, follows, posting or clicking.
 */
export function createInstagramAdapter(): PlatformAdapter {
  return {
    platform: 'instagram',
    // TODO(contribute): return true for www.instagram.com once scan() is implemented.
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
