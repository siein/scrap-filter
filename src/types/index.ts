/** Platforms the extension knows about. Add a new id here when adding an adapter. */
export type PlatformId = 'youtube' | 'facebook' | 'instagram'

/** Who published an item: a YouTube channel, Facebook page/profile or Instagram account. */
export interface PostSource {
  /** Stable, platform-prefixed id (e.g. "youtube:@handle"). Used for blocking, not display. */
  readonly id: string
  /** Display name shown in menus and settings. */
  readonly name: string
}

/** Normalised data an adapter extracts from one feed item. Platform-agnostic. */
export interface PostMetadata {
  /** Stable id for the item on its platform (video id, post id...). */
  readonly id: string
  readonly platform: PlatformId
  readonly title: string
  readonly description?: string
  readonly author?: string
  /** Real identity of the publisher when the page exposes one (more precise than the name). */
  readonly source?: PostSource
  readonly tags?: readonly string[]
  readonly kind: 'video' | 'short' | 'post' | 'reel'
}

/** How the profile is applied. */
export type FilterMode =
  /** Hide anything that does NOT match an interest. */
  | 'allowlist'
  /** Hide only items that match a blocked keyword. */
  | 'blocklist'

export interface InterestProfile {
  readonly enabled: boolean
  readonly mode: FilterMode
  /** Keywords the user cares about. */
  readonly interests: readonly string[]
  /** Keywords that always cause an item to be hidden. */
  readonly blocked: readonly string[]
  readonly platforms: Readonly<Record<PlatformId, boolean>>
  /** Show the small hide button on each post/video. */
  readonly showButton: boolean
  /** Channels/pages/accounts the user chose to hide completely. */
  readonly blockedSources: readonly PostSource[]
}

export interface ClassificationResult {
  readonly hide: boolean
  readonly reason:
    | 'disabled'
    | 'manual'
    | 'blocked-source'
    | 'blocked-keyword'
    | 'no-interest-match'
    | 'interest-match'
    | 'no-rules'
  readonly matched: readonly string[]
}

/**
 * Contract every platform adapter implements.
 * See ARCHITECTURE.md ("Implementing a new adapter").
 */
export interface PlatformAdapter {
  readonly platform: PlatformId
  /** True if the adapter should run on the current page. */
  matches(url: URL): boolean
  /** Find feed items currently in the DOM that have not been processed yet. */
  scan(root: ParentNode): HTMLElement[]
  /** Pull classification-relevant data out of one feed item. May return null if not ready. */
  extractMetadata(el: HTMLElement): PostMetadata | null
  /**
   * Optional: where the hide button should sit for this item. Reels/shorts viewers are one huge
   * element, so the button goes on the video's own box instead of the item's corner.
   */
  buttonSpot?(el: HTMLElement): ButtonSpot | null
  /** Hide an item reversibly. */
  hidePost(el: HTMLElement): void
  /** Undo hidePost. */
  restorePost(el: HTMLElement): void
}

export interface ButtonSpot {
  readonly target: HTMLElement
  readonly side?: 'left' | 'right'
  readonly top?: number
  readonly offset?: number
  /** True for full-screen reel viewers: after hiding, move on to the next reel. */
  readonly viewer?: boolean
}

/** Messages between content scripts and the background worker. */
export type ExtensionMessage = { type: 'classify'; post: PostMetadata }
export type ClassifyResponse =
  { ok: true; result: ClassificationResult } | { ok: false; error: string }
