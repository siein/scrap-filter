import { chromium, expect, test, type BrowserContext } from '@playwright/test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const EXTENSION_PATH = resolve(__dirname, '../../build/chrome-mv3-prod')

let context: BrowserContext
let userDataDir: string
let extensionId: string

test.beforeAll(async () => {
  userDataDir = await mkdtemp(join(tmpdir(), 'scrap-filter-e2e-'))
  context = await chromium.launchPersistentContext(userDataDir, {
    headless: false, // extensions do not load in classic headless mode
    args: [`--disable-extensions-except=${EXTENSION_PATH}`, `--load-extension=${EXTENSION_PATH}`],
  })
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
  extensionId = new URL(worker.url()).host
})

test.afterAll(async () => {
  await context.close()
  await rm(userDataDir, { recursive: true, force: true })
})

test('options page: add an interest, and it persists across reloads', async () => {
  const page = await context.newPage()
  await page.goto(`chrome-extension://${extensionId}/options.html`)

  await page.getByLabel('Add to Interests').fill('rust programming')
  await page.getByRole('button', { name: 'Add' }).first().click()
  await expect(page.getByRole('button', { name: 'rust programming', exact: true })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('button', { name: 'rust programming', exact: true })).toBeVisible()
})

test('options page: removing a keyword works', async () => {
  const page = await context.newPage()
  await page.goto(`chrome-extension://${extensionId}/options.html`)
  await page.getByLabel('Add to Blocked words').fill('prank')
  await page.getByRole('button', { name: 'Add' }).nth(1).click()
  await page.getByRole('button', { name: 'Remove prank' }).click()
  await expect(page.getByRole('button', { name: 'prank', exact: true })).toHaveCount(0)
})
