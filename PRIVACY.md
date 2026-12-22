# Privacy Policy

_Last updated: 2026-12-22_

**Scrap Filter** (the "extension") hides items in your YouTube, Facebook and Instagram feeds that don't match keywords you choose.
This policy explains what data it handles. The short version: **it reads page content locally to do its job, and never stores it or sends anything anywhere.**

## What data the extension handles

| Data                                                                                                                      | Where it lives                                                                | Why                                                                      |
| ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| The keywords you type (interests, blocked words), the channels/pages/accounts you chose to hide, and your on/off settings | Your browser's extension storage (`storage.sync`), managed by your browser    | So your filter persists and follows your devices if you use browser sync |
| The ids of posts you hide by hand with the on-page button                                                                 | Your browser's local extension storage (`storage.local`), on this device only | So hidden posts stay hidden after a reload                               |
| Titles, captions, post text and author names shown on the page                                                            | In memory, in your browser tab, only while the page is open                   | To compare them with your keywords and decide whether to hide an item    |

## Website content

To decide whether to hide an item, the extension reads website content on YouTube, Facebook and Instagram pages: video titles, post text and captions, and channel or author names. This happens only inside your browser, in memory, and only while the page is open. The content is **not stored, logged, transmitted or shared**, and it is used only to compare against the keywords you chose.

## What the extension does NOT do

- It does **not** store or transmit page content, personal information or browsing history.
- It makes **no network requests** of its own. There is no server, no account, no analytics and no tracking.
- It does **not** sell or share data with anyone, because it has no data to share.
- It does **not** use remote code. All code ships inside the extension package.
- It does **not** click, like, follow, comment or post on your behalf. It only hides items on your screen.

## Sync storage

If you have browser sync turned on, your browser (for example Google Chrome) may sync your saved keywords across your
devices using its own sync service. That is handled by your browser under its own privacy policy, not by this extension.
You can remove your keywords at any time from the extension's options page, or by uninstalling the extension.

## Permissions

- `storage`: saves your keywords, settings, hidden channels/pages/accounts and the list of posts you hid by hand.
- `scripting`: registers a script on YouTube pages that reads the page's own video data so titles can be matched against your keywords.
- Access to `https://www.youtube.com/*`, `https://www.facebook.com/*` and `https://www.instagram.com/*`: reads feed item text and author names and hides items that don't match. Nothing is sent anywhere.

## Children

The extension is not directed at children and does not knowingly collect information from anyone.

## Changes

If this policy changes, the new version will be published in this repository with an updated date.

## Contact

Questions or concerns: open an issue at <https://github.com/siein/scrap-filter/issues>.
For security problems, follow [SECURITY.md](SECURITY.md) and do not post them publicly.
