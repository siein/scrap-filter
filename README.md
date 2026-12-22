<p align="center">
  <img src="assets/icons/logo.svg" alt="Scrap Filter logo: a funnel turning clutter into one highlighted result" width="128" height="128">
</p>

<h1 align="center">Scrap Filter</h1>

<p align="center"><em>Only see what you actually care about.</em></p>

<p align="center">
  <a href="https://github.com/mohamednageh7/scrap-filter/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/mohamednageh7/scrap-filter/ci.yml?branch=main&label=build"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <a href="CHANGELOG.md"><img alt="Version" src="https://img.shields.io/badge/version-0.1.0-brightgreen.svg"></a>
  <a href="CONTRIBUTING.md"><img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-00e676.svg"></a>
</p>

> **Naming note:** the public, store-facing name is **Scrap Filter**. The npm package keeps its original
> internal name, `shit-filtration`, and browser stores can reject profanity, so the product name is kept clean. It is set in one place:
> [`src/config/brand.ts`](src/config/brand.ts) (plus `displayName` in `package.json`).

## The problem

Social feeds are optimised for time-on-site, not for what you came for. You open YouTube to learn
Rust and scroll past prank reels, drama and clickbait. Blocking individual channels is whack-a-mole.

**Scrap Filter flips it around.** You describe what you care about; everything else is hidden.

- Tell it your interests (`rust`, `machine learning`, `woodworking`) and, optionally, words you never want to see.
- It scans the feed as you browse and hides items that don't match. Hidden items are never deleted, and filtering can be switched off at any time.
- Everything happens **locally in your browser**. No account, no server, no data leaves your machine.

It only **hides content on your screen**. It never likes, follows, comments, posts or clicks anything for you.

## Status

| Platform  | Status                                                                                                                     |
| --------- | -------------------------------------------------------------------------------------------------------------------------- |
| YouTube   | ✅ Working. Verified on search results; home, Shorts and sidebar are covered by selectors but need more real-world testing |
| Facebook  | 🧩 **Help wanted**: [stub with a checklist](ARCHITECTURE.md#implementing-a-new-adapter)                                    |
| Instagram | 🧩 **Help wanted**: [stub with a checklist](ARCHITECTURE.md#implementing-a-new-adapter)                                    |

| Browser | Status                                                                                |
| ------- | ------------------------------------------------------------------------------------- |
| Chrome  | ✅ builds (`chrome-mv3`)                                                              |
| Edge    | ✅ builds (`edge-mv3`)                                                                |
| Firefox | 🟡 builds (`firefox-mv3`); not yet manually tested in Firefox, so testers are welcome |
| Safari  | 🗓️ planned, see [docs/SAFARI.md](docs/SAFARI.md)                                      |

## Screenshots

<!-- TODO: add screenshots/GIFs to docs/images/ and link them here. -->

_Screenshots coming soon: options page, YouTube before/after._

## Install from source

You need **Node.js 22+** (see `.nvmrc`) and **pnpm 10** (`corepack enable` activates the right one).

```bash
git clone https://github.com/mohamednageh7/scrap-filter.git
cd scrap-filter
corepack enable
pnpm install
pnpm build            # builds all three targets into build/
```

Then load the build for your browser:

**Chrome / Edge**

1. Open `chrome://extensions` (Edge: `edge://extensions`) and enable **Developer mode**.
2. Click **Load unpacked** and select `build/chrome-mv3-prod` (Edge: `build/edge-mv3-prod`).

**Firefox**

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and pick `build/firefox-mv3-prod/manifest.json`.
   (Temporary add-ons are removed when Firefox restarts.)

**Safari**: not supported yet, see [docs/SAFARI.md](docs/SAFARI.md).

Then open the extension's **options page**, add a few interests, and visit YouTube.

## Quick start for contributors

```bash
pnpm install
pnpm dev              # live-reloading Chrome build at build/chrome-mv3-dev
pnpm test             # unit tests
pnpm lint && pnpm typecheck
```

New to the project? Look for issues labelled
[`good-first-issue`](../../labels/good-first-issue) and
[`platform:facebook`](../../labels/platform%3Afacebook) /
[`platform:instagram`](../../labels/platform%3Ainstagram).
Read [CONTRIBUTING.md](CONTRIBUTING.md) first, and [ARCHITECTURE.md](ARCHITECTURE.md) to see how the pieces fit.

## Documentation

| Doc                                                  | What's in it                                                         |
| ---------------------------------------------------- | -------------------------------------------------------------------- |
| [CONTRIBUTING.md](CONTRIBUTING.md)                   | Setup, conventions, **how to add a platform adapter**, PR process    |
| [ARCHITECTURE.md](ARCHITECTURE.md)                   | Data flow, classification pipeline, multi-browser builds             |
| [docs/SAFARI.md](docs/SAFARI.md)                     | Plan for Safari support                                              |
| [docs/STORE_SUBMISSION.md](docs/STORE_SUBMISSION.md) | Naming, permissions and review notes for the stores                  |
| [PRIVACY.md](PRIVACY.md)                             | Privacy policy: what data the extension handles (none sent anywhere) |
| [SECURITY.md](SECURITY.md)                           | How to report a vulnerability (privately)                            |
| [CHANGELOG.md](CHANGELOG.md)                         | Release history                                                      |

## Known limitations

- **Infinite scroll with a very narrow filter.** Hidden items take no space, so if _nearly everything_ on a
  page is hidden, YouTube keeps loading more results (we measured ~140 items loaded and hidden for a search
  where nothing matched, versus ~20 normally). Tracked as a design problem: a cap or a "N hidden" placeholder is the likely fix.
- **Keyword limit.** Settings sync through the browser's `storage.sync`, which allows about 8 KB per item.
  The options page refuses to save past about 7 KB (a few hundred keywords) and shows an error instead of losing data.
- **Fast edits.** `storage.sync` allows roughly 120 writes per minute; clicking through hundreds of edits
  very quickly can hit that and show a save error (the UI rolls back to what is stored).
- Platform DOMs change without notice. Selectors live in one file per adapter to keep fixes small.
- Matching is keyword-based for now. Semantic matching is a [documented future phase](ARCHITECTURE.md#phase-2-semantic-matching-future).
  Languages without spaces (Chinese, Japanese, Thai, ...) match by substring; others match whole words.

## License

[MIT](LICENSE)
