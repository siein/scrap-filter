# Safari support (placeholder)

**Status: not implemented.** This page records the plan so a contributor with a Mac can pick it up.
The core code is written against `webextension-polyfill` and standard WebExtension APIs, so
Safari should need packaging work rather than a rewrite. Nothing here has been tried yet.

## Plan

Safari extensions are shipped inside a native macOS/iOS app. Apple provides a converter that wraps
an existing web extension in an Xcode project:

```bash
pnpm build:chrome   # the Chrome MV3 build is the input
xcrun safari-web-extension-converter build/chrome-mv3-prod \
  --project-location build/safari \
  --app-name "Scrap Filter" \
  --bundle-identifier com.example.scrapfilter \
  --no-open
```

Then open the generated Xcode project, set a signing team, and build for macOS (and iOS if wanted).
Requirements: macOS with Xcode, and a (paid) Apple Developer account to distribute.

## Things to check (likely trouble spots)

- **`world: "MAIN"` content script** (the `ytInitialData` bridge). Support in Safari for registering
  main-world scripts dynamically varies by version. If it fails, the YouTube adapter already falls back to
  reading the DOM, but verify that.
- **Service-worker background.** Safari's MV3 support has differed from Chrome's; test message passing
  between the content script and the background.
- **`storage.sync`.** Behaviour and quotas differ; confirm the profile persists.
- **Permissions UX.** Safari asks users to grant per-site access manually.
- **Plasmo has no Safari target**, so we convert the Chrome build rather than adding a new Plasmo target.

## Definition of done

- [ ] A documented, scripted conversion (`pnpm package:safari` or similar)
- [ ] Manual test of the options page and YouTube filtering on macOS Safari
- [ ] CI job on a macOS runner that at least runs the converter
- [ ] README and ARCHITECTURE updated

Interested? Comment on the `browser:safari` issue.
