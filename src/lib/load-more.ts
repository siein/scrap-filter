/**
 * After the user hides something, make the site fetch more so the gap fills in.
 *  - Feeds: infinite scroll only loads when the page is scrolled near the bottom, so a nudge is
 *    needed when hiding left too little below the viewport.
 *  - Reel viewers: move on to the next visible reel.
 * Rate-limited so hiding many items in a row can never trigger a runaway load loop.
 */
const WINDOW_MS = 10_000
const MAX_PER_WINDOW = 6
let recent: number[] = []

function allowed(): boolean {
  const now = Date.now()
  recent = recent.filter((t) => now - t < WINDOW_MS)
  if (recent.length >= MAX_PER_WINDOW) return false
  recent.push(now)
  return true
}

const isHidden = (el: HTMLElement) => getComputedStyle(el).display === 'none'

function nextVisibleSibling(el: HTMLElement): HTMLElement | null {
  let n = el.nextElementSibling as HTMLElement | null
  while (n && isHidden(n)) n = n.nextElementSibling as HTMLElement | null
  return n
}

export function loadMore(el: HTMLElement | null, viewer = false, delayMs = 350): void {
  if (!allowed()) return
  setTimeout(() => {
    if (viewer) {
      // Only advance if THIS reel really is hidden now (a keyword block may not have hidden it).
      if (el && isHidden(el))
        nextVisibleSibling(el)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
      return
    }
    const remaining = document.documentElement.scrollHeight - (window.scrollY + window.innerHeight)
    if (remaining > window.innerHeight * 2) return // plenty below: the site will load on its own
    window.dispatchEvent(new Event('scroll'))
    window.scrollBy(0, 1)
    window.scrollBy(0, -1)
  }, delayMs)
}
