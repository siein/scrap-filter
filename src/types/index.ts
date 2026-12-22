/** Platforms the extension knows about. Add a new id here when adding an adapter. */
export type PlatformId = 'youtube' | 'facebook' | 'instagram'

/** Normalised data an adapter extracts from one feed item. Platform-agnostic. */
export interface PostMetadata {
  /** Stable id for the item on its platform (video id, post id...). */
  readonly id: string
  readonly platform: PlatformId
  readonly title: string
  readonly description?: string
  readonly author?: string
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
}

export interface ClassificationResult {
  readonly hide: boolean
  readonly reason:
    'disabled' | 'manual' | 'blocked-keyword' | 'no-interest-match' | 'interest-match' | 'no-rules'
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
  /** Hide an item reversibly. */
  hidePost(el: HTMLElement): void
  /** Undo hidePost. */
  restorePost(el: HTMLElement): void
}

/** Messages between content scripts and the background worker. */
export type ExtensionMessage = { type: 'classify'; post: PostMetadata }
export type ClassifyResponse =
  { ok: true; result: ClassificationResult } | { ok: false; error: string }
