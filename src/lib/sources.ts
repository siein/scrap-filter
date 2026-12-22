import type { PlatformId, PostSource } from '~types'

/** Build a platform-prefixed id so the same handle on two platforms never collides. */
export const sourceId = (platform: PlatformId, ref: string): string =>
  `${platform}:${ref.toLowerCase()}`

export function makeSource(
  platform: PlatformId,
  ref: string | null,
  name: string | undefined,
): PostSource | undefined {
  if (!ref) return undefined
  return { id: sourceId(platform, ref), name: (name || ref).slice(0, 100) }
}

/** /@handle, /channel/UCxxxx, /c/name or /user/name. */
export function youtubeChannelRef(href: string): string | null {
  try {
    const { pathname } = new URL(href, 'https://www.youtube.com')
    const handle = /^\/(@[\w.-]+)/.exec(pathname)?.[1]
    if (handle) return handle
    const legacy = /^\/(?:channel|c|user)\/([\w.-]+)/.exec(pathname)?.[1]
    return legacy ?? null
  } catch {
    return null
  }
}

const FB_RESERVED = new Set(
  (
    'watch reel reels stories groups marketplace gaming events friends photo photos video videos hashtag login ' +
    'home.php permalink.php share pages search notifications messages bookmarks settings help ads business public ' +
    'directory policies privacy people'
  ).split(' '),
)

/** /profile.php?id=123 -> "id:123"; /some.page -> "name:some.page". */
export function facebookProfileRef(href: string): string | null {
  try {
    const url = new URL(href, 'https://www.facebook.com')
    if (!url.hostname.endsWith('facebook.com')) return null
    if (url.pathname === '/profile.php') {
      const id = url.searchParams.get('id')
      return id && /^\d+$/.test(id) ? `id:${id}` : null
    }
    const slug = /^\/([A-Za-z0-9.]{3,})\/?$/.exec(url.pathname)?.[1]
    return slug && !FB_RESERVED.has(slug.toLowerCase()) ? `name:${slug}` : null
  } catch {
    return null
  }
}

const IG_RESERVED = new Set([
  'explore',
  'reels',
  'reel',
  'direct',
  'accounts',
  'stories',
  'p',
  'tv',
])

/** Username from "/user/", "/user/reels/" style hrefs. Rejects site sections. */
export function instagramUsername(href: string): string | null {
  const m = /^\/([A-Za-z0-9._]+)\/(?:reels?\/)?$/.exec(href)
  return m && !IG_RESERVED.has((m[1] as string).toLowerCase()) ? (m[1] as string) : null
}
