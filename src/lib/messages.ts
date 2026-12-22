// NOTE: keep the namespace import. `import { z } from 'zod'` breaks at runtime under Plasmo's Parcel 2.9
// bundler ("z.string is not a function") even though unit tests pass. See CONTRIBUTING.md.
import browser from 'webextension-polyfill'
import * as z from 'zod'
import type { ClassificationResult, ClassifyResponse, PostMetadata } from '~types'

const str = z.string().max(2000)

/** Runtime validation: the background worker never trusts what a content script sends. */
export const postSchema = z.object({
  id: z.string().max(200),
  platform: z.enum(['youtube', 'facebook', 'instagram']),
  title: str,
  description: str.optional(),
  author: str.optional(),
  source: z.object({ id: z.string().max(200), name: str }).optional(),
  tags: z.array(str).max(100).optional(),
  kind: z.enum(['video', 'short', 'post', 'reel']),
})

export const messageSchema = z.object({ type: z.literal('classify'), post: postSchema })

/** Content-script side: ask the background worker for a verdict. */
export async function requestClassification(post: PostMetadata): Promise<ClassificationResult> {
  const res = (await browser.runtime.sendMessage({ type: 'classify', post })) as ClassifyResponse
  if (!res?.ok) throw new Error(res?.error ?? 'no response from background')
  return res.result
}
