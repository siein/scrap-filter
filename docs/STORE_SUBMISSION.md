# Store submission notes (maintainers)

Checklist and background for publishing to the Chrome Web Store, Firefox Add-ons (AMO) and Microsoft
Edge Add-ons. This is guidance, not a guarantee: store policies change, so read the current policy
before each submission.

## Public name

The npm package is internally named `shit-filtration`. **Do not use that as the store listing name**: store
reviewers can reject profanity in names and descriptions. The public name is a single constant:

- `src/config/brand.ts` → `BRAND_NAME` (used by the options page and popup)
- `package.json` → `displayName` (used by Plasmo for the manifest `name`)

To rename, change both, run `pnpm build`, and check `build/*/manifest.json`.
Alternatives considered: "Scrap Filter" (current), "No BS Feed".

Also keep profanity out of listing text, screenshots, the `description` in `package.json`, and the
GitHub repository description if you link to it from the listing.

## Before you submit

- [ ] Replace the remaining placeholder: the Gecko id `scrap-filter@example.invalid` in `package.json`
      (use an id or domain you control; it can't change later). Only needed for Firefox.
- [ ] Privacy policy URL for the store form: `https://github.com/siein/scrap-filter/blob/main/PRIVACY.md`
- [ ] Version in `package.json` matches `CHANGELOG.md`.
- [ ] Build from a clean checkout: `pnpm install --frozen-lockfile && pnpm build`.
- [ ] Take real screenshots (stores need them) and a 128px icon (`assets/icons`).
- [ ] Prepare a privacy policy URL if the store asks. The honest statement is: the extension collects no data and makes no network requests; settings are stored in the browser's sync storage.

## Permissions to justify

| Permission                          | Why                                                                                       |
| ----------------------------------- | ----------------------------------------------------------------------------------------- |
| `storage`                           | Save the user's keywords (sync across their devices)                                      |
| `scripting`                         | Added by Plasmo to register the page-world script used to read YouTube's public page data |
| Host: `https://www.youtube.com/*`   | Read feed item titles and hide non-matching items                                         |
| Host: `https://www.facebook.com/*`  | Read post text and author names in the feed and hide non-matching posts                   |
| Host: `https://www.instagram.com/*` | Read captions and author names in the feed and hide non-matching posts                    |

Three hosts, each limited to its own site. Request the narrowest permissions that work, because broad
host permissions slow reviews.

## Reviewer-facing description of behaviour

> The extension runs on supported sites, reads the visible title/channel/description of each feed
> item, compares it with keywords the user typed in the options page, and hides items that don't
> match. All processing happens locally. No data is sent anywhere. It does not click, like, follow
> or post.

## Store-specific notes

- **Chrome Web Store:** one-time developer fee; single-purpose policy applies (this fits: "filter feeds by interests"). Upload the zip from `pnpm package:chrome` or CI.
- **Firefox (AMO):** requires the source code and build instructions for reviewers because the code is bundled. Point them to this repo and `pnpm install && pnpm build:firefox`. The `gecko.id` must be set. **Not yet tested in Firefox**, so smoke-test before submitting.
- **Edge Add-ons:** accepts the Chromium build (`edge-mv3`). Free to publish.
