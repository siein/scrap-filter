import { describe, expect, it } from 'vitest'
import { facebookProfileRef, instagramUsername, makeSource, youtubeChannelRef } from './sources'

describe('sources', () => {
  it('youtube channel refs', () => {
    expect(youtubeChannelRef('/@SomeOne')).toBe('@SomeOne')
    expect(youtubeChannelRef('https://www.youtube.com/channel/UCabc123')).toBe('UCabc123')
    expect(youtubeChannelRef('/c/legacy')).toBe('legacy')
    expect(youtubeChannelRef('/watch?v=abc')).toBeNull()
  })

  it('facebook profile refs', () => {
    expect(facebookProfileRef('/profile.php?id=12345')).toBe('id:12345')
    expect(facebookProfileRef('https://www.facebook.com/some.page/')).toBe('name:some.page')
    expect(facebookProfileRef('/profile.php?id=abc')).toBeNull()
    expect(facebookProfileRef('/watch/')).toBeNull()
    expect(facebookProfileRef('/reel/123')).toBeNull()
    expect(facebookProfileRef('https://evil.example/some.page/')).toBeNull()
  })

  it('instagram usernames', () => {
    expect(instagramUsername('/someone/')).toBe('someone')
    expect(instagramUsername('/someone/reels/')).toBe('someone')
    expect(instagramUsername('/explore/')).toBeNull()
    expect(instagramUsername('/p/abc/')).toBeNull()
    expect(instagramUsername('/reels/audio/123/')).toBeNull()
  })

  it('makeSource lowercases the id, keeps the display name, and needs a ref', () => {
    expect(makeSource('youtube', '@Abc', 'Abc TV')).toEqual({ id: 'youtube:@abc', name: 'Abc TV' })
    expect(makeSource('youtube', null, 'x')).toBeUndefined()
  })
})
