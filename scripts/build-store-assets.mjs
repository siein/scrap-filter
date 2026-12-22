// Generates the Chrome Web Store graphic assets that are not screenshots.
// Output: store-assets/  (24-bit PNG, no alpha, exact sizes the store requires)
// Usage: pnpm store-assets
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'store-assets')
await mkdir(out, { recursive: true })

const logo = await readFile(join(root, 'assets', 'icons', 'logo.svg'), 'utf8')
// Reuse the logo's inner shapes so the tiles always match the icon.
const logoInner = logo.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')

const tile = (w, h, logoSize) => {
  const pad = Math.round(h * 0.14)
  const textX = pad * 2 + logoSize
  const title = Math.round(h * 0.2)
  const sub = Math.round(h * 0.085)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="#1A1A2E"/>
  <circle cx="${w * 0.86}" cy="${h * 0.15}" r="${h * 0.5}" fill="#00E676" opacity="0.07"/>
  <g transform="translate(${pad} ${(h - logoSize) / 2}) scale(${logoSize / 128})">${logoInner}</g>
  <text x="${textX}" y="${h * 0.5}" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="${title}" fill="#FFFFFF">Scrap Filter</text>
  <text x="${textX}" y="${h * 0.5 + sub * 2.1}" font-family="Helvetica, Arial, sans-serif" font-size="${sub}" fill="#00E676">Only see what you actually care about.</text>
</svg>`
}

const flat = (pipeline) =>
  pipeline.flatten({ background: '#1A1A2E' }).removeAlpha().png({ compressionLevel: 9 })

await writeFile(
  join(out, 'promo-small-440x280.png'),
  await flat(sharp(Buffer.from(tile(440, 280, 130)))).toBuffer(),
)
await writeFile(
  join(out, 'promo-marquee-1400x560.png'),
  await flat(sharp(Buffer.from(tile(1400, 560, 300)))).toBuffer(),
)

// Store icon: 128x128 (the store allows transparency here; keep the rounded tile).
await writeFile(
  join(out, 'store-icon-128x128.png'),
  await readFile(join(root, 'assets', 'icons', 'icon-128.png')),
)
console.log('wrote promo tiles and store icon to store-assets/')
