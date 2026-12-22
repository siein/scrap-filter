# Architecture

This document explains how Scrap Filter is put together and why. Read it before making a
non-trivial change, and especially before [adding a platform adapter](#implementing-a-new-adapter).

## One-paragraph summary

A **content script** on each supported site watches the feed, asks a platform **adapter** to find
posts and extract their text, and sends that text to the **background service worker**. The
worker loads the user's **interest profile** from `storage.sync`, runs the **classifier**, and
replies "hide" or "keep". The content script then hides or restores the post. Nothing leaves the
browser.

## Data flow

```
 ┌─────────────────────────── page (youtube.com) ───────────────────────────┐
 │                                                                          │
 │  MAIN world                       isolated world (content script)        │
 │  youtube-main-world.ts            youtube.ts + lib/runner.ts             │
 │  reads window.ytInitialData ──►   MutationObserver ─► adapter.scan()     │
 │      postMessage(videos)          adapter.extractMetadata() ─┐           │
 │                                   adapter.hidePost()/restore ◄┤          │
 └───────────────────────────────────────────────────────────────┼──────────┘
                                                runtime.sendMessage│▲ verdict
                                                                   ▼│
                                   ┌─── background service worker ──┴──┐
                                   │ validate sender + message (zod)   │
                                   │ loadProfile() ◄─ storage.sync     │
                                   │ classify(post, profile)           │
                                   └───────────────────────────────────┘
                                                ▲
                          options page / popup ─┘ (React, write the profile)
```

| Piece                                 | Where                              | Responsibility                                         |
| ------------------------------------- | ---------------------------------- | ------------------------------------------------------ |
| Shared types and the adapter contract | `src/types/`                       | `PlatformAdapter`, `PostMetadata`, `InterestProfile`   |
| Platform adapters                     | `src/adapters/<platform>/`         | Everything that knows a site's DOM                     |
| Content scripts (entry points)        | `src/contents/`                    | Wire an adapter to the runner; one file per platform   |
| Runner                                | `src/lib/runner.ts`                | Platform-agnostic observe → classify → hide loop       |
| Classifier                            | `src/lib/classifier/`              | Pure function: `classify(post, profile) → verdict`     |
| Storage wrapper                       | `src/lib/storage/`                 | Typed, validated access to `storage.sync`              |
| Messaging                             | `src/lib/messages.ts`              | Message schema and the content-script side of the call |
| Background worker                     | `src/background/index.ts`          | Validates requests, loads profile, classifies          |
| Options page and popup                | `src/options.tsx`, `src/popup.tsx` | React UI that edits the profile                        |
| Brand                                 | `src/config/brand.ts`              | The one place the public name lives                    |

### Why the classifier runs in the background

- **One source of truth.** Content scripts on three sites and two UI pages all share one implementation.
- **Smaller, safer content scripts.** Content scripts run inside third-party pages. The less they hold (settings, logic) the better.
- **Future semantic matching.** An embedding model is far too heavy to load into every tab. It belongs in one place.

The cost is a message per post. That is cheap, and the runner de-duplicates so each post is classified once per profile change.

> MV3 service workers are shut down when idle, so the worker holds **no state**. It reads the profile from storage on each request.

## Why every platform needs its own adapter

Facebook, Instagram and YouTube share nothing structurally:

- **Different DOMs.** YouTube uses custom elements (`ytd-rich-item-renderer`), Facebook uses obfuscated, rotating class names under `role="feed"`, Instagram uses `article` elements and permalink patterns.
- **Different data sources.** YouTube embeds rich JSON (`ytInitialData`). The others mostly don't, so text must be read from the DOM.
- **Different "what is a post"** (video, Short, reel, post, ad) and different ways to hide one without leaving a visual gap (virtualised feeds, grids).
- **They change often.** Isolating all of that behind one interface means a DOM change breaks one adapter, not the product.

Everything platform-specific lives in `src/adapters/<platform>/`. Everything else is shared.

### The adapter contract

Defined in [`src/types/index.ts`](src/types/index.ts):

```ts
interface PlatformAdapter {
  platform: PlatformId
  matches(url: URL): boolean // should we run on this page?
  scan(root: ParentNode): HTMLElement[] // ALL candidate post elements under root (stateless)
  extractMetadata(el: HTMLElement): PostMetadata | null // null = not ready yet, retry later
  hidePost(el: HTMLElement): void // reversible
  restorePost(el: HTMLElement): void // undo hidePost
}
```

Rules every adapter follows:

1. **`scan` is stateless.** Return every candidate, including ones already seen. The runner remembers what it has processed (per element, per post id, per profile version), so it also copes with feeds that recycle DOM nodes.
2. **`extractMetadata` returns `null` when the post isn't rendered yet** (skeleton, lazy content). The runner retries on the next DOM mutation.
3. **Hiding is reversible.** Never remove nodes. Hide the outermost cell so grids don't keep an empty slot. The user can switch filtering off at any time.
4. **No interaction.** Adapters read the page and hide things. They never click, like, follow or post.
5. **Selectors live in one place** at the top of the adapter file.

## The runner

[`src/lib/runner.ts`](src/lib/runner.ts) is the shared loop:

`MutationObserver` → debounce (150 ms) → `adapter.scan()` → `extractMetadata()` → `classify` (via the background) → `hidePost()` / `restorePost()`.

- **Fails open.** If classification errors (worker asleep, bad response) the post is left visible.
- Two entry points: `scan()` handles only new or changed items (cheap, used for DOM mutations and new page data), while `rescan()` re-classifies **everything** and is used only when the profile changes.
- Remembers `element → "postId@generation"` in a `WeakMap`, so unchanged posts aren't re-sent. If an element is recycled and its content becomes unreadable, the stale verdict is dropped and the element is restored.
- The scan debounce (150 ms) has a 500 ms maximum wait, so continuous page churn can't postpone filtering forever.
- If the extension is updated or reloaded while a page is open, the orphaned content script detects `Extension context invalidated` and stops itself.

## YouTube specifics

- **Metadata source 1: `ytInitialData`.** Only visible from the page's own JS world, so
  `src/contents/youtube-main-world.ts` runs in the `MAIN` world, extracts a compact list of videos
  (`adapters/youtube/initial-data.ts`) and hands it to the isolated content script with
  `window.postMessage`. The isolated content script loads later than the page-world one, so it announces itself with a "ready" message and the page-world script re-sends the current data. **The bridge is not authenticated:** page and content script share one window, so any page script could post the same message. We treat the payload as an untrusted hint: shapes are validated, string lengths and the number of videos per message are capped, bursts are coalesced into one scan, and the worst a spoofed message can do is change which of the user's own keywords match.
- The parser has a node budget (200k) and a cycle guard, because `ytInitialData` is page-controlled.
- **Metadata source 2: the DOM** (`#video-title`, channel name). Used for anything `ytInitialData` doesn't cover, such as items loaded after navigation.
- Plasmo registers `MAIN`-world scripts at runtime from the background worker. If that registration is ever late or fails, the adapter keeps working from the DOM alone.
- YouTube is a single-page app: the content script re-scans on `yt-navigate-finish`.

## Classification pipeline

### Phase 1: keyword matching (implemented)

`classify(post, profile)` in [`src/lib/classifier/keyword-classifier.ts`](src/lib/classifier/keyword-classifier.ts) is a **pure function**:

1. If filtering is off, or the platform is turned off → keep.
2. Build the searchable text: title + description + author + tags, normalised (lower-case, diacritics stripped, whitespace collapsed).
3. **Blocked words win.** Any whole-word/phrase match → hide.
4. In **allowlist** mode: hide unless an interest matches. No interests configured → keep everything (never hide on an empty profile).
5. In **blocklist** mode: keep everything not blocked.

Matching is whole-word and Unicode-aware, so `cat` does not match `scatter` and `c++` works. Keywords are matched literally, never as regular expressions.

### Phase 2: semantic matching (future)

Keywords miss synonyms ("ML" vs "machine learning") and context. The plan:

- Introduce a `Matcher` interface (`score(post, profile) → number`) that the keyword matcher implements, and add an **embedding matcher** beside it.
- Run a small on-device sentence-embedding model (e.g. via `transformers.js` / ONNX Runtime Web) **in the background worker or an offscreen document**. Never in content scripts.
- Embed each interest once and cache the vectors in `storage.local`. Embed posts on demand and compare by cosine similarity against a user-adjustable threshold.
- Combine: blocked words still win; then `keyword OR semantic ≥ threshold` keeps a post.
- Constraints to respect: no network calls, bounded model size, graceful fallback to keywords while the model loads.

Not implemented yet. Open an issue to discuss before starting.

## Storage

One key, `interestProfile`, in `storage.sync` (so it follows the user across devices), validated with zod. **Reads** fall back to safe defaults when stored data is missing or corrupt, so a bad value can never break filtering. **Writes are strict:** `saveProfile` throws on an invalid or oversized profile (limit about 7 KB, under the browser's 8 KB per-item quota) and never replaces the user's data with defaults. The UI (`use-profile.ts`) applies each update to the latest state, serialises saves, and rolls back with an error message when a save fails.

All browser APIs go through `webextension-polyfill` (`import browser from 'webextension-polyfill'`), so the same code runs on Chrome, Edge and Firefox.

## Multi-browser build strategy

One codebase, one Plasmo project, three targets:

| Command              | Target        | Output                   |
| -------------------- | ------------- | ------------------------ |
| `pnpm build:chrome`  | `chrome-mv3`  | `build/chrome-mv3-prod`  |
| `pnpm build:edge`    | `edge-mv3`    | `build/edge-mv3-prod`    |
| `pnpm build:firefox` | `firefox-mv3` | `build/firefox-mv3-prod` |

Plasmo generates each manifest from `package.json` (`manifest` field) and the files in `src/`. Differences it handles for us: Chrome/Edge use a `service_worker` background, Firefox uses `background.scripts`; Firefox needs `browser_specific_settings.gecko.id` (set in `package.json`).

Rules for cross-browser code:

- Use `webextension-polyfill`, never bare `chrome.*`.
- Avoid APIs that exist in only one browser. If one is unavoidable, feature-detect it.
- Test in Chrome **and** Firefox before merging anything that touches the background worker, storage or manifest.

**Safari** will use Apple's `safari-web-extension-converter` on the Chrome build. Plan and caveats: [docs/SAFARI.md](docs/SAFARI.md).

## Security model

- Minimal permissions: `storage`, plus host access only for sites that have a working adapter. (Plasmo also adds `scripting`, which it needs to register the `MAIN`-world script.)
- The background worker accepts messages only from this extension (`sender.id`), and validates every message with zod.
- Content scripts treat anything from the page as hostile: origin check, shape validation, length caps.
- No remote code, no analytics, no network requests.

## Implementing a new adapter

This is the main extension point, and where we most want contributions. Facebook and Instagram have first implementations; their selectors need ongoing care as those sites change markup.

**Start here:** [`src/adapters/facebook/facebook-adapter.ts`](src/adapters/facebook/facebook-adapter.ts) and [`src/adapters/instagram/instagram-adapter.ts`](src/adapters/instagram/instagram-adapter.ts). Each has a "CONTRIBUTE HERE" banner and `TODO(contribute)` markers.

### What "done" means for an adapter

- [ ] **Selectors** for feed posts (and reels/videos where the platform has them), in one block at the top of the file. Prefer stable hooks (`role`, `aria-*`, semantic tags, `href` patterns) over generated class names.
- [ ] **`matches(url)`** returns true only on pages the adapter supports.
- [ ] **`scan(root)`** returns the outermost hideable element for every post, de-duplicated and stateless.
- [ ] **`extractMetadata(el)`** returns `{ id, platform, title, author?, description?, kind }`. `id` must be stable per post (from a permalink if possible). Return `null` while the post is still a loading skeleton.
- [ ] **`hidePost` / `restorePost`** are reversible and leave no gap in the layout.
- [ ] **Fixtures and tests.** Save a sanitised snippet of the real feed HTML to `tests/fixtures/<platform>/` and add `<platform>-adapter.test.ts` (copy [`youtube-adapter.test.ts`](src/adapters/youtube/youtube-adapter.test.ts)). Remove personal data from fixtures.
- [ ] **Content script** `src/contents/<platform>.ts` (copy [`youtube.ts`](src/contents/youtube.ts), swap the adapter, set `matches`).
- [ ] **Host permission** for the site added to `manifest.host_permissions` in `package.json`.
- [ ] **Options page**: enable the platform's checkbox in `src/options.tsx` (`ready: true`).
- [ ] Add tests next to the adapter (see the Facebook adapter test for the pattern).
- [ ] **Manual test** in Chrome and Firefox on the real site, logged in and logged out. Describe what you checked in the PR.
- [ ] **Docs**: update the README status table and `CHANGELOG.md` (Unreleased).

### Gotchas to expect

- **Obfuscated, rotating class names** on Facebook and Instagram. Don't depend on them.
- **Virtualised feeds:** elements are recycled for different posts. That's why the runner keys on the post id, so make sure `extractMetadata` returns the id of what is _currently_ in the element.
- **Skeleton loaders:** return `null` until real text exists.
- **Ads and sponsored posts:** decide deliberately whether to treat them as posts. Say what you chose in the PR.
- **Text in nested spans:** use `textContent` and normalise whitespace.
- **Never `innerHTML`** with page content.

### Ground rules

Adapters only read and hide. **Automating likes, follows, comments, posting or any other interaction is out of scope and will not be merged.** See [CONTRIBUTING.md](CONTRIBUTING.md#scope-what-we-will-not-merge).
