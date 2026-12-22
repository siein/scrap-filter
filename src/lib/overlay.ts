import type { PlatformAdapter, PostMetadata, PostSource } from '~types'
import { loadMore } from '~lib/load-more'
import { BRAND_NAME } from '~config/brand'
import { suggestKeywords } from '~lib/keyword-suggestions'
import { addManualHidden, manualKey, removeManualHidden } from '~lib/manual-hidden'
import { loadProfile, onProfileChange, saveProfile } from '~lib/storage/profile-storage'

/**
 * A small button on each post/video. Click it to hide that item, everything from its author, or
 * posts mentioning a word from it. Everything is client-side and user-initiated: this never
 * clicks, likes, follows or posts for the user on the site itself.
 *
 * Built in a closed shadow root so page CSS cannot restyle it and page scripts cannot reach it.
 */
export interface OverlayOptions {
  readonly adapter: PlatformAdapter
  /** Where to place the button on each item. Defaults to the top-right corner. */
  readonly side?: 'left' | 'right'
  readonly top?: number
  readonly offset?: number
}

const ATTR = 'data-sf-btn'
const NOUN = { youtube: 'channel', facebook: 'page', instagram: 'account' } as const
const FUNNEL =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4 2v-8z"/></svg>'

const STYLE = `
:host{all:initial}
button{all:unset;box-sizing:border-box;cursor:pointer;font:600 13px/1.2 system-ui,sans-serif}
.fab{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:rgba(26,26,46,.72);color:#fff;opacity:.55;transition:opacity .15s}
.fab:hover,.fab:focus-visible{opacity:1;outline:2px solid #00e676}
.menu{position:absolute;top:36px;min-width:230px;max-width:290px;background:#1a1a2e;color:#fff;border-radius:10px;padding:6px;box-shadow:0 8px 24px rgba(0,0,0,.45)}
.menu button{display:block;width:100%;padding:9px 10px;border-radius:7px}
.menu button:hover,.menu button:focus-visible{background:rgba(255,255,255,.12)}
.hd{padding:6px 10px 2px;font:11px system-ui,sans-serif;opacity:.6}
.chips{display:flex;flex-wrap:wrap;gap:6px;padding:4px 8px 8px}
.chips button{width:auto;padding:5px 10px;border-radius:999px;background:rgba(0,230,118,.18)}
`

function toast(message: string, undo?: () => void): void {
  const host = document.createElement('div')
  host.style.cssText =
    'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647'
  const root = host.attachShadow({ mode: 'closed' })
  root.innerHTML = `<style>${STYLE}.t{display:flex;gap:14px;align-items:center;background:#1a1a2e;color:#fff;padding:10px 16px;border-radius:10px;font:13px system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.45)}.t button{color:#00e676;padding:2px 4px}</style><div class="t" role="status"><span></span></div>`
  root.querySelector('span')!.textContent = message
  const done = () => host.remove()
  if (undo) {
    const b = document.createElement('button')
    b.textContent = 'Undo'
    b.addEventListener('click', () => {
      undo()
      done()
    })
    root.querySelector('.t')!.append(b)
  }
  document.body.append(host)
  setTimeout(done, 7000)
}

export function startOverlay(opts: OverlayOptions): { stop(): void } {
  const { adapter, side = 'right', top = 8, offset = 8 } = opts
  const hosts = new Set<HTMLElement>()
  let active = true
  let timer: ReturnType<typeof setTimeout> | undefined

  async function changeBlocked(word: string, add: boolean): Promise<void> {
    const p = await loadProfile()
    const has = p.blocked.some((b) => b.toLowerCase() === word.toLowerCase())
    if (add === has) return
    await saveProfile({
      ...p,
      blocked: add
        ? [...p.blocked, word]
        : p.blocked.filter((b) => b.toLowerCase() !== word.toLowerCase()),
    })
  }

  async function changeSource(source: PostSource, add: boolean): Promise<void> {
    const p = await loadProfile()
    const has = p.blockedSources.some((s) => s.id === source.id)
    if (add === has) return
    await saveProfile({
      ...p,
      blockedSources: add
        ? [...p.blockedSources, source]
        : p.blockedSources.filter((s) => s.id !== source.id),
    })
  }

  async function blockSource(el: HTMLElement, source: PostSource, viewer: boolean): Promise<void> {
    try {
      await changeSource(source, true)
      toast(
        `Hiding everything from ${source.name.slice(0, 40)}.`,
        () => void changeSource(source, false),
      )
      loadMore(el, viewer, 700)
    } catch {
      toast('Could not save (too many blocked sources?).')
    }
  }

  async function hideOne(el: HTMLElement, post: PostMetadata, viewer: boolean): Promise<void> {
    const key = manualKey(post)
    await addManualHidden(key)
    adapter.hidePost(el)
    loadMore(el, viewer)
    toast('Hidden.', () => {
      void removeManualHidden(key)
      adapter.restorePost(el)
    })
  }

  async function block(
    el: HTMLElement,
    word: string,
    label: string,
    viewer: boolean,
  ): Promise<void> {
    try {
      await changeBlocked(word, true)
      loadMore(el, viewer, 700)
      toast(`${label} hidden from now on.`, () => void changeBlocked(word, false))
    } catch {
      toast('Could not save (too many blocked words?).')
    }
  }

  function attach(el: HTMLElement): void {
    const spot = adapter.buttonSpot?.(el) ?? null
    const target = spot?.target ?? el
    const viewer = spot?.viewer === true
    const btnSide = spot?.side ?? side
    const host = document.createElement('div')
    host.setAttribute(ATTR, '1')
    host.style.cssText = `position:absolute;top:${spot?.top ?? top}px;${btnSide}:${spot?.offset ?? offset}px;z-index:2147483000`
    const root = host.attachShadow({ mode: 'closed' })
    root.innerHTML = `<style>${STYLE}</style><button class="fab" aria-label="${BRAND_NAME}: hide options" aria-haspopup="menu">${FUNNEL}</button>`
    const fab = root.querySelector<HTMLButtonElement>('.fab')!
    let menu: HTMLElement | null = null

    const close = () => {
      menu?.remove()
      menu = null
      document.removeEventListener('click', onOutside, true)
      document.removeEventListener('keydown', onKey, true)
    }
    const onOutside = (e: Event) => {
      if (!e.composedPath().includes(host)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }

    // The page's own handlers (open post, play video, navigate) must never see these events.
    for (const type of [
      'click',
      'mousedown',
      'mouseup',
      'pointerdown',
      'pointerup',
      'touchstart',
    ]) {
      host.addEventListener(type, (e) => {
        e.stopPropagation()
        if (type === 'click') e.preventDefault()
      })
    }

    fab.addEventListener('click', () => {
      if (menu) return close()
      const post = adapter.extractMetadata(el)
      if (!post) return
      menu = document.createElement('div')
      menu.className = 'menu'
      menu.setAttribute('role', 'menu')
      menu.style.cssText = btnSide === 'right' ? 'right:0' : 'left:0'

      const item = (text: string, fn: () => void, parent: HTMLElement = menu!) => {
        const b = document.createElement('button')
        b.setAttribute('role', 'menuitem')
        b.textContent = text
        b.addEventListener('click', () => {
          close()
          fn()
        })
        parent.append(b)
      }

      item('Hide this', () => void hideOne(el, post, viewer))
      if (post.source) {
        const source = post.source
        item(
          `Hide everything from this ${NOUN[post.platform]}: ${source.name.slice(0, 36)}`,
          () => void blockSource(el, source, viewer),
        )
      } else if (post.author) {
        // No reliable identity on this item: fall back to matching the name as a keyword.
        const author = post.author
        item(
          `Hide anything mentioning ${author.slice(0, 36)}`,
          () => void block(el, author, author.slice(0, 40), viewer),
        )
      }
      const words = suggestKeywords(`${post.title} ${post.description ?? ''}`)
      if (words.length) {
        const hd = document.createElement('div')
        hd.className = 'hd'
        hd.textContent = 'Hide anything mentioning:'
        const chips = document.createElement('div')
        chips.className = 'chips'
        for (const w of words) item(w, () => void block(el, w, `"${w}"`, viewer), chips)
        menu.append(hd, chips)
      }
      root.append(menu)
      document.addEventListener('click', onOutside, true)
      document.addEventListener('keydown', onKey, true)
      menu.querySelector<HTMLElement>('button')?.focus()
    })

    if (getComputedStyle(target).position === 'static') target.style.position = 'relative'
    target.append(host)
    hosts.add(host)
  }

  function scan(): void {
    if (!active) return
    for (const el of adapter.scan(document)) {
      const target = adapter.buttonSpot?.(el)?.target ?? el
      if (target.querySelector(`:scope > [${ATTR}]`)) continue
      // Skip loading placeholders: there is nothing to hide yet.
      if (adapter.extractMetadata(el)) attach(el)
    }
  }

  function removeAll(): void {
    for (const h of hosts) h.remove()
    hosts.clear()
  }

  function schedule(): void {
    if (timer !== undefined) return
    timer = setTimeout(() => {
      timer = undefined
      scan()
    }, 250)
  }

  const observer = new MutationObserver(schedule)
  observer.observe(document.documentElement, { childList: true, subtree: true })

  const apply = (p: { showButton: boolean; platforms: Record<string, boolean> }) => {
    active = p.showButton && p.platforms[adapter.platform] !== false
    if (active) scan()
    else removeAll()
  }
  void loadProfile().then(apply, () => scan())
  const off = onProfileChange(apply)

  return {
    stop() {
      active = false
      observer.disconnect()
      off()
      if (timer !== undefined) clearTimeout(timer)
      removeAll()
    },
  }
}
