// Exports assets/icons/logo.svg to PNGs at the sizes browsers need.
// Usage: pnpm icons
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'icons')
const svg = await readFile(join(dir, 'logo.svg'))

// Plasmo looks for assets/icon.png and derives the manifest icon sizes from it.
// Rendered large so its downscaling stays crisp.
await writeFile(
  join(dir, '..', 'icon.png'),
  await sharp(svg, { density: 72 * 4 * 4 })
    .resize(512, 512)
    .png({ compressionLevel: 9 })
    .toBuffer(),
)
console.log('wrote assets/icon.png (512x512, consumed by Plasmo)')

for (const size of [16, 32, 48, 128]) {
  // High density keeps small sizes crisp instead of blurry downsampling.
  const png = await sharp(svg, { density: ((72 * Math.max(size, 128)) / 128) * 4 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toBuffer()
  await writeFile(join(dir, `icon-${size}.png`), png)
  console.log(`wrote icon-${size}.png`)
}
