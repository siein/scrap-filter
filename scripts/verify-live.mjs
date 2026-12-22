// Checks the Facebook/Instagram adapters against the REAL, logged-in sites.
// You sign in yourself in the window that opens (the script never sees or types credentials);
// the login is kept in .live-profile/ (gitignored) so you only do it once.
// Usage: pnpm build:chrome && pnpm verify:live
import { chromium } from '@playwright/test'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import readline from 'node:readline/promises'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const ext = resolve(root, 'build/chrome-mv3-prod')
const ctx = await chromium.launchPersistentContext(join(root, '.live-profile'), {
  headless: false,
  viewport: { width: 1280, height: 800 },
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
})
const rl = readline.createInterface({ input: process.stdin, output: process.stdout })

const SITES = [
  ['facebook', 'https://www.facebook.com/', '[role="feed"] [role="article"]'],
  ['instagram', 'https://www.instagram.com/', 'main article'],
]
try {
  for (const [name, url, sel] of SITES) {
    const page = await ctx.newPage()
    await page.goto(url)
    await rl.question(
      `\n[${name}] Log in in the window if needed, wait for the feed, then press Enter here... `,
    )
    await page.mouse.wheel(0, 2500)
    await page.waitForTimeout(3000)
    const r = await page.evaluate(
      (s) => ({
        posts: document.querySelectorAll(s).length,
        hidden: document.querySelectorAll('[data-sf-hidden]').length,
      }),
      sel,
    )
    console.log(`[${name}] posts found by selector: ${r.posts}, hidden by extension: ${r.hidden}`)
    if (r.posts === 0)
      console.log(
        `[${name}] 0 posts: the selectors in the adapter no longer match the site. Fix SELECTORS.`,
      )
  }
} finally {
  rl.close()
  await ctx.close()
}
