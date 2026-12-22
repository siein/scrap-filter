import type { ClassificationResult, PlatformAdapter, PostMetadata } from '~types'

export interface RunnerOptions {
  readonly adapter: PlatformAdapter
  /** Asks the background worker (or a test double) for a verdict. */
  readonly classify: (post: PostMetadata) => Promise<ClassificationResult>
  readonly root?: ParentNode
  readonly debounceMs?: number
  /** Upper bound on how long continuous DOM churn can postpone a scan. */
  readonly maxWaitMs?: number
}

export interface Runner {
  /** Process new/changed items only. Cheap; safe to call often. */
  scan(): void
  /** Re-classify EVERY item (call after the profile changes). */
  rescan(): void
  stop(): void
}

const CONTEXT_INVALIDATED = 'Extension context invalidated'

/**
 * Platform-agnostic loop shared by all content scripts:
 * MutationObserver -> debounce -> adapter.scan -> extractMetadata -> classify -> hide/restore.
 *
 * Feeds are virtualised and elements get recycled for different posts, so we remember
 * "element -> post id @ generation" and only re-classify when either changes.
 */
export function startRunner(opts: RunnerOptions): Runner {
  const { adapter, classify, root = document, debounceMs = 150, maxWaitMs = 500 } = opts
  const seen = new WeakMap<HTMLElement, string>()
  let generation = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let firstPending: number | undefined
  let stopped = false

  async function processElement(el: HTMLElement): Promise<void> {
    const post = adapter.extractMetadata(el)
    if (!post) {
      // Recycled/unloaded node: drop any stale verdict so old content never stays hidden.
      if (seen.delete(el)) adapter.restorePost(el)
      return
    }

    const key = `${post.id}@${generation}`
    if (seen.get(el) === key) return
    seen.set(el, key)

    try {
      const result = await classify(post)
      if (stopped || seen.get(el) !== key) return // superseded while waiting
      if (result.hide) adapter.hidePost(el)
      else adapter.restorePost(el)
    } catch (err) {
      // Only clear OUR entry: a newer in-flight classification must not be discarded.
      if (seen.get(el) === key) seen.delete(el)
      if (String(err).includes(CONTEXT_INVALIDATED)) {
        stop() // orphaned after an extension update/reload: stop hammering a dead context
        return
      }
      console.debug('[scrap-filter] classify failed (leaving item visible)', err) // fail open
    }
  }

  function run(): void {
    if (stopped) return
    for (const el of adapter.scan(root)) void processElement(el)
  }

  function schedule(): void {
    if (stopped) return
    const now = Date.now()
    firstPending ??= now
    if (timer !== undefined) clearTimeout(timer)
    // Debounce, but never starve: continuous churn (live chat, ads) still scans every maxWaitMs.
    const wait = Math.max(0, Math.min(debounceMs, maxWaitMs - (now - firstPending)))
    timer = setTimeout(() => {
      firstPending = undefined
      run()
    }, wait)
  }

  function stop(): void {
    stopped = true
    observer.disconnect()
    if (timer !== undefined) clearTimeout(timer)
  }

  const observer = new MutationObserver(schedule)
  const target = root instanceof Document ? root.documentElement : (root as Node)
  observer.observe(target, { childList: true, subtree: true })
  run()

  return {
    scan: run,
    rescan() {
      generation += 1
      run()
    },
    stop,
  }
}
