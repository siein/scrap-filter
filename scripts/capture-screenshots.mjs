// Captures Chrome Web Store screenshots (1280x800, 24-bit PNG) from the real built extension.
// Requires: pnpm build:chrome first. Opens a visible Chromium window (extensions need headed mode).
// Usage: pnpm screenshots
import { chromium } from '@playwright/test'
import { mkdtemp, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const ext = resolve(root, 'build/chrome-mv3-prod')
const out = join(root, 'store-assets')
await mkdir(out, { recursive: true })

const dir = await mkdtemp(join(tmpdir(), 'scrap-filter-shots-'))
const ctx = await chromium.launchPersistentContext(dir, {
  headless: false,
  viewport: { width: 1280, height: 800 },
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
})

async function save(page, name) {
  const buf = await page.screenshot({ type: 'png' })
  await sharp(buf).flatten({ background: '#ffffff' }).removeAlpha().png().toFile(join(out, name))
  console.log('saved', name)
}

try {
  const worker = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'))
  const id = new URL(worker.url()).host

  // 1. Options page with a realistic profile.
  const opts = await ctx.newPage()
  await opts.goto(`chrome-extension://${id}/options.html`)
  const add = async (label, index, words) => {
    for (const w of words) {
      await opts.getByLabel(label).fill(w)
      await opts.getByRole('button', { name: 'Add' }).nth(index).click()
    }
  }
  await add('Add to Interests', 0, ['javascript', 'typescript', 'web development', 'open source'])
  await add('Add to Blocked words', 1, ['prank', 'reaction', 'clickbait'])
  await opts.waitForTimeout(500)
  await save(opts, 'screenshot-1-options-1280x800.png')

  // 2. Real YouTube results with the filter active (interest: javascript).
  const yt = await ctx.newPage()
  await yt.goto(
    'https://www.youtube.com/results?search_query=javascript+vs+python+vs+rust&sp=EgIQAQ%253D%253D',
    { waitUntil: 'domcontentloaded' },
  )
  for (const name of [/reject all/i, /accept all/i]) {
    const b = yt.getByRole('button', { name }).first()
    if (await b.isVisible({ timeout: 3000 }).catch(() => false)) {
      await b.click()
      break
    }
  }
  await yt.waitForSelector('ytd-video-renderer', { timeout: 20000 }).catch(() => {})
  await yt.waitForTimeout(3000)
  const stats = await yt.evaluate(() => ({
    total: document.querySelectorAll('ytd-video-renderer').length,
    hidden: document.querySelectorAll('[data-sf-hidden]').length,
  }))
  console.log('youtube items', stats)
  await save(yt, 'screenshot-2-youtube-filtered-1280x800.png')
} finally {
  await ctx.close()
  await rm(dir, { recursive: true, force: true })
}
