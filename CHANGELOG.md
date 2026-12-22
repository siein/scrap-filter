# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> **Releasing:** every release must move the entries under `Unreleased` into a new
> version heading (with the date), update the compare links at the bottom, and bump
> `version` in `package.json` to match. See [CONTRIBUTING.md](CONTRIBUTING.md#releasing).

## [Unreleased]

## [0.3.0] - 2026-12-22

### Added

- Hide a whole **YouTube channel, Facebook page or Instagram account** from the on-page menu. Matches the real identity (handle, profile id, username), not the name as a keyword. Manage them in Options.
- Facebook and Instagram **Reels viewers** now get the button (placed on the video) and can be filtered.
- After you hide something the site loads more so the gap fills in (reel viewers move on to the next reel). Rate-limited.

## [0.2.0] - 2026-12-22

### Added

- On-page hide button on every post and video (YouTube, Facebook, Instagram): hide one item, everything from its author, or anything mentioning a word from it, each with Undo.
- Setting to turn the button off, and a button to unhide everything hidden by hand.

### Added

- Facebook and Instagram adapters (beta), content scripts, and host permissions for both.
- `pnpm verify:live` and `docs/VERIFY_LIVE.md` to check selectors against the real sites.
- Real Firefox extension id (GUID).

## [0.1.0] - 2026-12-22

Initial scaffold.

### Added

- Plasmo (TypeScript + React) project building for `chrome-mv3`, `firefox-mv3` and `edge-mv3`
  from one codebase. Safari is documented as a placeholder in `docs/SAFARI.md`.
- Shared `PlatformAdapter` interface and a platform-agnostic content-script runner
  (MutationObserver, debounce, reversible hiding, fail-open on errors).
- **YouTube adapter**: DOM scanning, metadata from `ytInitialData` (page-world bridge) with a
  DOM fallback, covering videos, Shorts and the newer lockup layouts.
- **Keyword classification engine** (`src/lib/classifier`): whole-word and phrase matching,
  allowlist/blocklist modes, blocked words that always win.
- Background service worker that classifies on request, validating every message and sender.
- Options page (React) to add, edit and remove interest and blocked keywords, toggle platforms,
  and import/export the profile as JSON. Settings are stored in `storage.sync` through
  `webextension-polyfill` and validated with zod.
- Toolbar popup with an on/off switch.
- Stub **Facebook** and **Instagram** adapters marked "contribute here", with an
  implementation checklist in `ARCHITECTURE.md`.
- Logo (SVG) and PNG icons at 16, 32, 48 and 128 px, plus a script to regenerate them.
- Public display name behind a single constant (`src/config/brand.ts`).
- Vitest unit tests, Playwright E2E scaffold, ESLint, Prettier, husky and lint-staged.
- GitHub Actions CI (lint, typecheck, test, three-browser build), issue and PR templates,
  label taxonomy, CODEOWNERS, Dependabot.
- README, CONTRIBUTING, ARCHITECTURE, CODE_OF_CONDUCT, SECURITY and MIT LICENSE.

[Unreleased]: https://github.com/siein/scrap-filter/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/siein/scrap-filter/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/siein/scrap-filter/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/siein/scrap-filter/releases/tag/v0.1.0
