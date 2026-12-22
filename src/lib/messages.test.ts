import { beforeEach, describe, expect, it, vi } from 'vitest'

const sendMessage = vi.fn()
vi.mock('webextension-polyfill', () => ({ default: { runtime: { sendMessage } } }))

const { messageSchema, requestClassification } = await import('./messages')

const post = { id: '1', platform: 'youtube', title: 'T', kind: 'video' } as const

describe('messageSchema', () => {
  it('accepts a well-formed classify message', () => {
    expect(messageSchema.safeParse({ type: 'classify', post }).success).toBe(true)
  })

  it.each([
    ['unknown type', { type: 'other', post }],
    ['unknown platform', { type: 'classify', post: { ...post, platform: 'tiktok' } }],
    ['missing title', { type: 'classify', post: { id: '1', platform: 'youtube', kind: 'video' } }],
    ['oversized title', { type: 'classify', post: { ...post, title: 'x'.repeat(2001) } }],
    ['not an object', 'classify'],
  ])('rejects %s', (_name, input) => {
    expect(messageSchema.safeParse(input).success).toBe(false)
  })
})

describe('requestClassification', () => {
  beforeEach(() => {
    sendMessage.mockReset()
  })

  it('returns the background verdict', async () => {
    const result = { hide: true, reason: 'blocked-keyword', matched: ['x'] }
    sendMessage.mockResolvedValue({ ok: true, result })
    await expect(requestClassification(post)).resolves.toEqual(result)
    expect(sendMessage).toHaveBeenCalledWith({ type: 'classify', post })
  })

  it('throws when the background reports an error', async () => {
    sendMessage.mockResolvedValue({ ok: false, error: 'forbidden' })
    await expect(requestClassification(post)).rejects.toThrow('forbidden')
  })

  it('throws when there is no response at all', async () => {
    sendMessage.mockResolvedValue(undefined)
    await expect(requestClassification(post)).rejects.toThrow('no response')
  })
})
