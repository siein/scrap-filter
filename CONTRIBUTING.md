# Contributing

Thanks for helping! This guide gets you from zero to a merged pull request without needing to
ask anyone anything. If something here is unclear or wrong, fixing this file is a great first PR.

By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Scope: what we will not merge

**This project only hides and filters content, client-side.** It does not automate interactions.

Pull requests (and feature requests) that add any of the following **will be closed, no matter
how well written**:

- Automated liking, following, subscribing, commenting, reposting, sharing or posting.
- Auto-clicking, auto-scrolling to farm engagement, scraping at scale, or bypassing rate limits.
- Anything that sends users' browsing data to a server.
- Anything that violates a platform's terms of service by acting _for_ the user.

Why: we want to stay clearly on the right side of platform terms of service and keep user trust.
Reading what's on your own screen and hiding it is a different category from acting on your behalf.

Not sure whether an idea is in scope? Open an issue and ask first.

## Ways to contribute

- 🧩 **Build a platform adapter** (Facebook and Instagram are open). The highest-impact contribution. See [below](#adding-a-new-platform-adapter).
- 🐛 Fix a bug or keep a selector working when a site changes its markup.
- 🔎 Test in Firefox or Edge and report what you find.
- 📝 Improve docs, add screenshots.
- 💡 Improve matching (see the semantic-matching plan in [ARCHITECTURE.md](ARCHITECTURE.md#phase-2-semantic-matching-future)).

Look for the labels `good-first-issue`, `help-wanted`, `platform:facebook`, `platform:instagram`.

## Development setup

**Requirements:** Node.js 22+ (`.nvmrc`), Git, and pnpm 10 (`corepack enable` installs the pinned version). Please use **pnpm**, not npm or yarn: the lockfile and a few build workarounds depend on it.

```bash
git clone https://github.com/mohamednageh7/scrap-filter.git
cd scrap-filter
corepack enable
pnpm install          # also installs the pre-commit hook (husky)
pnpm dev              # watch build → build/chrome-mv3-dev
```

Load `build/chrome-mv3-dev` as an unpacked extension (see the [README](README.md#install-from-source)). Plasmo hot-reloads on save.

### Useful commands

| Command                                    | What it does                                        |
| ------------------------------------------ | --------------------------------------------------- |
| `pnpm dev`                                 | Development build with reload                       |
| `pnpm build`                               | Production build for Chrome, Firefox and Edge       |
| `pnpm build:chrome` / `:firefox` / `:edge` | One target                                          |
| `pnpm test` / `pnpm test:watch`            | Unit tests (Vitest)                                 |
| `pnpm test:coverage`                       | Unit tests with coverage (**80% minimum** enforced) |
| `pnpm test:e2e`                            | Playwright, in Chromium with the built extension    |
| `pnpm lint` / `pnpm format`                | ESLint / Prettier                                   |
| `pnpm typecheck`                           | `tsc --noEmit`                                      |
| `pnpm icons`                               | Regenerate PNG icons from `assets/icons/logo.svg`   |

A **pre-commit hook** runs ESLint and Prettier on staged files. If it fails, fix the issue and commit again. Please don't bypass it with `--no-verify`.

### Project layout

```
src/
  adapters/        one folder per platform: everything that knows a site's DOM
  background/      service worker: validates requests, classifies
  components/      shared React components
  config/brand.ts  the public product name (single place)
  contents/        content-script entry points (one per platform)
  lib/             classifier, storage wrapper, runner, messaging
  types/           shared TypeScript types and the PlatformAdapter contract
  options.tsx      options page      popup.tsx   toolbar popup
tests/
  e2e/             Playwright specs  fixtures/   saved HTML for adapter tests
docs/              Safari plan, store submission notes
```

Read [ARCHITECTURE.md](ARCHITECTURE.md) for how these fit together.

### Build gotchas (read this if the build breaks)

Plasmo bundles with an older Parcel, which causes a few non-obvious rules. They are all enforced or explained in code, but know them:

- **Do not add `"engines"` to `package.json`.** Parcel treats `engines.node` as a build target and Plasmo then fails with `Failed to resolve '../../src/popup.tsx'`. The Node version lives in `.nvmrc` and CI.
- **Import zod as `import * as z from 'zod'`**, not `import { z } from 'zod'`. The named form builds fine and passes unit tests but crashes at runtime (`z.string is not a function`). The E2E test catches this.
- **`.npmrc` (hoisted `node-linker`) and the `@mischnic/json-sourcemap` override in `package.json`** are needed for Plasmo to bundle. Don't remove them without re-running `pnpm build`.
- A green unit-test run does **not** prove the extension works. Before opening a PR that touches bundling, run `pnpm build:chrome && pnpm test:e2e`.

## Coding conventions

- **TypeScript, strict.** No `any` without a comment explaining why.
- **Immutability.** Create new objects instead of mutating (`{ ...profile, enabled: false }`, `[...items, x]`). Types use `readonly`.
- **Small files** (aim for 200–400 lines, hard limit 800) and small functions (under about 50 lines). Organise by feature, not by type.
- **Validate at boundaries.** Anything from storage, the page, or another extension context is untrusted: validate with zod.
- **Never use `innerHTML`** (or `insertAdjacentHTML`) with page-derived content. Use `textContent`.
- **No secrets, no network calls, no analytics.**
- **Handle errors explicitly.** Content scripts must **fail open**: if something breaks, show the post.
- **Cross-browser:** use `webextension-polyfill` (`import browser from 'webextension-polyfill'`), not `chrome.*`.
- **User-visible name** comes from `src/config/brand.ts`, never a string literal.
- Prettier and ESLint decide formatting. Don't argue with them in review.

### Tests

We write tests **first** (red → green → refactor) and keep coverage at **80% or higher** for `src/lib`, `src/adapters` and `src/background`.

- Unit tests sit next to the code (`thing.ts` → `thing.test.ts`).
- Adapter tests run against **saved HTML fixtures**, not the live site, so they are fast and deterministic.
- Add a regression test with every bug fix.
- Fixtures must not contain personal data (names, photos, ids that identify real people). Sanitise them.

## Commit messages: Conventional Commits

Format: `<type>(optional scope): <description>`. Imperative mood, lower-case, no trailing period.

| Type       | Use for                                 |
| ---------- | --------------------------------------- |
| `feat`     | New user-visible capability             |
| `fix`      | Bug fix                                 |
| `docs`     | Documentation only                      |
| `test`     | Adding or fixing tests                  |
| `refactor` | Code change that neither fixes nor adds |
| `perf`     | Performance improvement                 |
| `chore`    | Tooling, dependencies, housekeeping     |
| `ci`       | CI configuration                        |

Examples: `feat(youtube): hide Shorts shelf items` · `fix(classifier): match phrases containing punctuation` · `docs: clarify Firefox install`

Breaking change: add `!` and a `BREAKING CHANGE:` footer.

## Branch naming

`<type>/<short-kebab-description>`, for example `feat/facebook-adapter`, `fix/youtube-shorts-selector`, `docs/firefox-install`. Branch from `main`; don't commit to `main` directly.

## Adding a new platform adapter

This is the main extension point. The short version (the full checklist and gotchas are in [ARCHITECTURE.md](ARCHITECTURE.md#implementing-a-new-adapter)):

1. **Claim it.** Comment on the matching `platform:*` issue so two people don't build the same thing.
2. **Create the adapter** in `src/adapters/<platform>/<platform>-adapter.ts` exporting `createXAdapter(): PlatformAdapter`. For Facebook/Instagram, edit the existing stub. Put all selectors in one block at the top.
3. **Add a type id** if it's a new platform: extend `PlatformId` in `src/types/index.ts`, the zod enums in `src/lib/messages.ts` and `src/lib/storage/profile-schema.ts`, and the default `platforms` map.
4. **Write tests first** with an HTML fixture in `tests/fixtures/<platform>/`. Cover: `scan` finds posts without duplicates, `extractMetadata` (including `null` for skeletons), and `hidePost`/`restorePost` round-trip.
5. **Create the content script** `src/contents/<platform>.ts`. Copy [`youtube.ts`](src/contents/youtube.ts): set `config.matches`, build the adapter, call `startRunner`. Re-run on profile change.
6. **Request the host permission** in `package.json` → `manifest.host_permissions`. Keep it as narrow as possible.
7. **Enable it in the UI:** set `ready: true` for the platform in `src/options.tsx`.
8. **Verify for real:** `pnpm build:chrome`, load it, set an allowlist that matches nothing, and confirm posts disappear; add a matching interest and confirm they stay. Repeat in Firefox.
9. **Docs:** README status table, CHANGELOG (Unreleased). Remove the platform from `src/adapters/stubs.test.ts`.
10. Open the PR and describe what you tested (browsers, logged in/out, page types).

## Testing across browsers

| Browser | How                                                                                                      |
| ------- | -------------------------------------------------------------------------------------------------------- |
| Chrome  | `chrome://extensions` → Developer mode → Load unpacked → `build/chrome-mv3-prod` (or `-dev`)             |
| Edge    | `edge://extensions` → Developer mode → Load unpacked → `build/edge-mv3-prod`                             |
| Firefox | `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `build/firefox-mv3-prod/manifest.json` |

For Firefox, check the background worker's console from `about:debugging` → _Inspect_. Playwright can only load extensions in Chromium, so Firefox is a manual check; say in your PR that you did it.

**Manual smoke test** (2 minutes): open the options page, add an interest and a blocked word, reload the page to see they persist, then visit the platform with an allowlist that matches nothing (items vanish) and one that matches (items stay).

## Submitting a pull request

1. Fork the repo and create a branch (see naming above).
2. Make the change with tests. Keep PRs focused: one concern per PR.
3. Run locally: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.
4. Update docs and the `Unreleased` section of [CHANGELOG.md](CHANGELOG.md) for anything user-visible.
5. Push and open a PR using the template. Link the issue (`Closes #123`).
6. CI must be green (lint, typecheck, tests, all three browser builds). Respond to review comments by pushing more commits. We squash on merge.

This is a volunteer-run project, so reviews may take a while; a polite ping after a week is fine. Maintainers own `src/background/` and `src/lib/` (see [CODEOWNERS](.github/CODEOWNERS)) and will be requested automatically; platform adapters are open for community ownership.

## Releasing

(Maintainers.) Follow [SemVer](https://semver.org/): `fix` → patch, `feat` → minor, breaking → major (while `0.x`, breaking changes may land in minor releases).

1. Move `Unreleased` entries in `CHANGELOG.md` under a new `## [x.y.z] - YYYY-MM-DD` heading, and update the compare links at the bottom.
2. Bump `version` in `package.json` to match.
3. Commit `chore: release vX.Y.Z`, tag `vX.Y.Z`, push with tags.
4. Build the three targets and attach the zips to a GitHub release (CI can draft this: set the repo variable `DRAFT_RELEASES=true`).
5. Submit to the stores. See [docs/STORE_SUBMISSION.md](docs/STORE_SUBMISSION.md).

## Labels

`bug` · `enhancement` · `good-first-issue` · `help-wanted` · `platform:youtube` · `platform:facebook` · `platform:instagram` · `area:classifier` · `area:ui` · `browser:firefox` · `browser:safari` · `documentation` · `security` · `out-of-scope`

Definitions live in [`.github/labels.yml`](.github/labels.yml). A maintainer can apply them with `./scripts/sync-labels.sh`.

## Security

Never report vulnerabilities in a public issue. See [SECURITY.md](SECURITY.md).
