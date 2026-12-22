import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlatformAdapter, PostMetadata } from '~types'

const addManualHidden = vi.fn<(k: string) => Promise<void>>(async () => undefined)
const removeManualHidden = vi.fn<(k: string) => Promise<void>>(async () => undefined)
const saveProfile = vi.fn<(p: unknown) => Promise<void>>(async () => undefined)
let profile = {
  enabled: true,
  mode: 'allowlist',
  interests: [],
  blocked: [] as string[],
  platforms: { youtube: true, facebook: true, instagram: true },
  showButton: true,
  blockedSources: [] as Array<{ id: string; name: string }>,
}
let profileCb: ((p: typeof profile) => void) | undefined

vi.mock('~lib/manual-hidden', () => ({
  addManualHidden: (k: string) => addManualHidden(k),
  removeManualHidden: (k: string) => removeManualHidden(k),
  manualKey: (p: PostMetadata) => `${p.platform}:${p.id}`,
}))
vi.mock('~lib/storage/profile-storage', () => ({
  loadProfile: async () => profile,
  saveProfile: (p: unknown) => saveProfile(p),
  onProfileChange: (cb: typeof profileCb) => {
    profileCb = cb
    return () => undefined
  },
}))

import { startOverlay } from './overlay'

// Capture closed shadow roots so the test can drive the real UI.
const roots = new Map<Element, ShadowRoot>()
const realAttach = Element.prototype.attachShadow
beforeEach(() => {
  Element.prototype.attachShadow = function (init) {
    const r = realAttach.call(this, { ...init, mode: 'open' })
    roots.set(this, r)
    return r
  }
})
afterEach(() => {
  Element.prototype.attachShadow = realAttach
  roots.clear()
  document.body.innerHTML = ''
  vi.clearAllMocks()
  profile = { ...profile, showButton: true, blocked: [] }
})

const flush = () => new Promise((r) => setTimeout(r, 0))

function makeAdapter(): PlatformAdapter {
  return {
    platform: 'facebook',
    matches: () => true,
    scan: (root) => [...root.querySelectorAll<HTMLElement>('.post')],
    extractMetadata: (el) =>
      el.dataset.ready === '0'
        ? null
        : {
            id: el.id,
            platform: 'facebook',
            title: 'Learning kubernetes networking basics',
            author: 'Jane Doe',
            kind: 'post',
          },
    hidePost: (el) => el.setAttribute('data-hidden', '1'),
    restorePost: (el) => el.removeAttribute('data-hidden'),
  }
}

function setup() {
  document.body.innerHTML =
    '<div class="post" id="p1"></div><div class="post" id="p2" data-ready="0"></div>'
  return startOverlay({ adapter: makeAdapter() })
}
const hostOf = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-sf-btn]')
const fabOf = (el: HTMLElement) => roots.get(hostOf(el)!)!.querySelector<HTMLButtonElement>('.fab')!

describe('overlay', () => {
  it('adds a button to loaded items only and removes it on stop', async () => {
    const o = setup()
    await flush()
    expect(hostOf(document.getElementById('p1')!)).not.toBeNull()
    expect(hostOf(document.getElementById('p2')!)).toBeNull()
    o.stop()
    expect(hostOf(document.getElementById('p1')!)).toBeNull()
  })

  it('"Hide this" hides the item and remembers it; Undo restores it', async () => {
    const o = setup()
    await flush()
    const p1 = document.getElementById('p1')!
    fabOf(p1).click()
    const menu = roots.get(hostOf(p1)!)!.querySelector('.menu')!
    const hide = [...menu.querySelectorAll('button')].find((b) => b.textContent === 'Hide this')!
    hide.click()
    await flush()
    expect(addManualHidden).toHaveBeenCalledWith('facebook:p1')
    expect(p1.hasAttribute('data-hidden')).toBe(true)

    const toastHost = [...roots.keys()].find((k) => k.parentElement === document.body)!
    roots.get(toastHost)!.querySelector<HTMLButtonElement>('.t button')!.click()
    expect(removeManualHidden).toHaveBeenCalledWith('facebook:p1')
    expect(p1.hasAttribute('data-hidden')).toBe(false)
    o.stop()
  })

  it('offers author and keyword blocking, saving to the profile', async () => {
    const o = setup()
    await flush()
    const p1 = document.getElementById('p1')!
    fabOf(p1).click()
    const menu = roots.get(hostOf(p1)!)!.querySelector('.menu')!
    const labels = [...menu.querySelectorAll('button')].map((b) => b.textContent)
    expect(labels).toContain('Hide anything mentioning Jane Doe')
    expect(labels).toContain('kubernetes')

    ;[...menu.querySelectorAll('button')].find((b) => b.textContent === 'kubernetes')!.click()
    await flush()
    expect(saveProfile).toHaveBeenCalledWith(expect.objectContaining({ blocked: ['kubernetes'] }))
    o.stop()
  })

  it('offers to hide a whole channel/page/account when the item has a source', async () => {
    document.body.innerHTML = '<div class="post" id="p1"></div>'
    const adapter = makeAdapter()
    const base = adapter.extractMetadata
    adapter.extractMetadata = (el) => ({
      ...(base(el) as PostMetadata),
      source: { id: 'facebook:name:jane', name: 'Jane Doe' },
    })
    const o = startOverlay({ adapter })
    await flush()
    const p1 = document.getElementById('p1')!
    fabOf(p1).click()
    const menu = roots.get(hostOf(p1)!)!.querySelector('.menu')!
    const item = [...menu.querySelectorAll('button')].find((b) =>
      b.textContent?.startsWith('Hide everything from this page'),
    )!
    expect(item.textContent).toContain('Jane Doe')
    item.click()
    await flush()
    expect(saveProfile).toHaveBeenCalledWith(
      expect.objectContaining({ blockedSources: [{ id: 'facebook:name:jane', name: 'Jane Doe' }] }),
    )
    o.stop()
  })

  it('places the button on the spot the adapter chooses (reel viewers)', async () => {
    document.body.innerHTML = '<div class="post" id="p1"><div id="box"></div></div>'
    const adapter = makeAdapter()
    adapter.buttonSpot = (el) => ({
      target: el.querySelector<HTMLElement>('#box')!,
      side: 'left',
      offset: 64,
      viewer: true,
    })
    const o = startOverlay({ adapter })
    await flush()
    const box = document.getElementById('box')!
    expect(box.querySelector('[data-sf-btn]')).not.toBeNull()
    expect(document.getElementById('p1')!.querySelector(':scope > [data-sf-btn]')).toBeNull()
    expect((box.querySelector('[data-sf-btn]') as HTMLElement).style.left).toBe('64px')
    o.stop()
  })

  it('does not let clicks reach the page', async () => {
    const o = setup()
    await flush()
    const p1 = document.getElementById('p1')!
    const pageClick = vi.fn()
    p1.addEventListener('click', pageClick)
    fabOf(p1).click()
    expect(pageClick).not.toHaveBeenCalled()
    o.stop()
  })

  it('goes away when the setting is turned off', async () => {
    const o = setup()
    await flush()
    profileCb?.({ ...profile, showButton: false })
    expect(hostOf(document.getElementById('p1')!)).toBeNull()
    o.stop()
  })
})
