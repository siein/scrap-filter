const MAX_CLIMB = 40

/**
 * Reel/short viewers are not <article>s: each reel is a div around a single <video>. The reel
 * "item" is the highest ancestor that still holds only that one video (its parent is the list).
 * Verified on the live Facebook and Instagram reel viewers.
 *
 * `exclude` skips videos that already belong to a feed post handled by the normal scan.
 */
export function findSingleVideoItems(root: ParentNode, exclude: string): HTMLElement[] {
  const items = new Set<HTMLElement>()
  root.querySelectorAll<HTMLVideoElement>('video').forEach((video) => {
    if (video.closest(exclude)) return
    let item: HTMLElement = video
    for (let i = 0; i < MAX_CLIMB; i++) {
      const parent = item.parentElement
      if (!parent || parent === document.body || parent.matches('main,[role="main"]')) break
      if (parent.querySelectorAll('video').length !== 1) break
      item = parent
    }
    // A single loaded video makes the climb run up to the page shell. Reel items are about one
    // screen tall, so anything much bigger is that shell, not a reel.
    const h = item.getBoundingClientRect().height
    if (h > window.innerHeight * 1.6) return
    if (item !== video) items.add(item)
  })
  return [...items]
}

/** Longest non-empty auto-direction text block: the caption. */
export function longestText(el: ParentNode, skip?: string): string {
  return (
    [...el.querySelectorAll<HTMLElement>('[dir="auto"]')]
      .map((d) => d.textContent?.trim() ?? '')
      .filter((t) => t && t !== skip)
      .sort((a, b) => b.length - a.length)[0] ?? ''
  )
}

/** The box that tightly wraps the video: the right place to put a button inside a reel. */
export function videoBox(item: HTMLElement): HTMLElement | null {
  return item.querySelector('video')?.parentElement ?? null
}
