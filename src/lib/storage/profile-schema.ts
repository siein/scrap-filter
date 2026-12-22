// NOTE: keep the namespace import. `import { z } from 'zod'` breaks at runtime under Plasmo's Parcel 2.9
// bundler ("z.string is not a function") even though unit tests pass. See CONTRIBUTING.md.
import * as z from 'zod'
import type { InterestProfile } from '~types'

const keywordList = z.array(z.string().max(100)).max(500)

export const profileSchema = z.object({
  enabled: z.boolean(),
  mode: z.enum(['allowlist', 'blocklist']),
  interests: keywordList,
  blocked: keywordList,
  platforms: z.object({ youtube: z.boolean(), facebook: z.boolean(), instagram: z.boolean() }),
  // Added after 0.1.0: older stored profiles lack it, so default instead of resetting everything.
  showButton: z.boolean().default(true),
  blockedSources: z
    .array(z.object({ id: z.string().max(200), name: z.string().max(200) }))
    .max(200)
    .default([]),
})

export const DEFAULT_PROFILE: InterestProfile = Object.freeze({
  enabled: true,
  mode: 'allowlist',
  interests: [],
  blocked: [],
  platforms: Object.freeze({ youtube: true, facebook: true, instagram: true }),
  showButton: true,
  blockedSources: [],
})

/** Validate untrusted data (storage, imported JSON). Falls back to defaults if invalid. */
export function parseProfile(raw: unknown): InterestProfile {
  const result = profileSchema.safeParse(raw)
  return result.success ? result.data : DEFAULT_PROFILE
}

/** Strict variant for user imports, where we want to surface the error. */
export function parseProfileStrict(raw: unknown): InterestProfile {
  return profileSchema.parse(raw)
}
