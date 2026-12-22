/**
 * Single source of truth for the public-facing name.
 *
 * The npm package/internal name is "shit-filtration"; the GitHub repo is "scrap-filter". Store reviewers may flag profanity,
 * so everything user-visible reads from here. Switching names is a one-line change
 * (also update "displayName" in package.json, which Plasmo uses for the manifest).
 */
export const BRAND_NAME = 'Scrap Filter'
export const BRAND_TAGLINE = 'Only see what you actually care about.'
