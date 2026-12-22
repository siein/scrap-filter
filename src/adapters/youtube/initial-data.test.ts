import { describe, expect, it } from 'vitest'
import { collectVideos } from './initial-data'

describe('collectVideos', () => {
  it('reads videoRenderer with runs and simpleText', () => {
    const data = {
      contents: [
        {
          videoRenderer: {
            videoId: 'abc',
            title: { runs: [{ text: 'Rust ' }, { text: 'tutorial' }] },
            ownerText: { runs: [{ text: 'Some Channel' }] },
            descriptionSnippet: { runs: [{ text: 'Learn ownership' }] },
          },
        },
      ],
    }
    expect(collectVideos(data)).toEqual([
      {
        videoId: 'abc',
        title: 'Rust tutorial',
        author: 'Some Channel',
        description: 'Learn ownership',
        isShort: false,
      },
    ])
  })

  it('reads reels and shorts lockups as shorts', () => {
    const data = {
      a: { reelItemRenderer: { videoId: 'r1', headline: { simpleText: 'Funny cat' } } },
      b: {
        shortsLockupViewModel: {
          onTap: { innertubeCommand: { reelWatchEndpoint: { videoId: 's1' } } },
          overlayMetadata: { primaryText: { content: 'Dance challenge' } },
        },
      },
    }
    const out = collectVideos(data)
    expect(out.map((v) => [v.videoId, v.isShort])).toEqual(
      expect.arrayContaining([
        ['r1', true],
        ['s1', true],
      ]),
    )
  })

  it('reads new lockupViewModel videos', () => {
    const data = {
      lockupViewModel: {
        contentType: 'LOCKUP_CONTENT_TYPE_VIDEO',
        contentId: 'l1',
        metadata: { lockupMetadataViewModel: { title: { content: 'Lockup title' } } },
      },
    }
    expect(collectVideos(data)[0]).toMatchObject({ videoId: 'l1', title: 'Lockup title' })
  })

  it('skips entries without id or title and tolerates junk', () => {
    expect(collectVideos({ videoRenderer: { videoId: 'x' } })).toEqual([])
    expect(collectVideos(null)).toEqual([])
    expect(collectVideos('string')).toEqual([])
  })

  it('de-duplicates by video id', () => {
    const v = { videoId: 'dup', title: { simpleText: 'T' } }
    expect(collectVideos({ a: { videoRenderer: v }, b: { videoRenderer: v } })).toHaveLength(1)
  })

  it('survives cyclic data without hanging', () => {
    const node: Record<string, unknown> = {
      videoRenderer: { videoId: 'cyc', title: { simpleText: 'Cyclic' } },
    }
    node.self = node
    node.list = [node]
    expect(collectVideos(node).map((v) => v.videoId)).toEqual(['cyc'])
  })

  it('stops after a node budget on enormous input', () => {
    // 250k leaves wrapped in objects exceeds the 200k node budget; the walk must terminate.
    const wide = { items: Array.from({ length: 250_000 }, () => ({})) }
    const started = Date.now()
    expect(collectVideos(wide)).toEqual([])
    expect(Date.now() - started).toBeLessThan(2000)
  })
})
