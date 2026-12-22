# Verifying Facebook and Instagram against the live sites

The Facebook and Instagram adapters are unit-tested on **synthetic** markup, because the real feeds
need a login and change often. Before each release, check them on the real sites:

1. `pnpm build:chrome`
2. `pnpm verify:live`
3. A Chromium window opens. **Log in yourself** (the script never handles credentials; the session
   is kept in the gitignored `.live-profile/` folder). Wait for the feed, then press Enter in the terminal.
4. The script scrolls and reports, per site, how many posts the adapter's selectors found and how
   many the extension hid. `0 posts` means the markup changed: fix `SELECTORS` in
   `src/adapters/<site>/<site>-adapter.ts`.

Then eyeball it: add an interest that matches some of your feed and confirm only matching posts stay.
This is a read-only check. Never script likes, follows, posting or any other action on these sites.
