// Draws every size of the app icon from one drawing: a striped awning over a car, on the
// green of the shop. Run it again after changing the drawing:
//
//   node scripts/make-icons.mjs
//
// The same drawing is in components/shop/AppMark.tsx (side menu, sign-in page).
import { writeFile } from 'node:fs/promises'
import sharp from 'sharp' // comes with Next.js

const GREEN = '#14402F'
const CREAM = '#FFFAF0'
const STRIPE = '#2F7A58'

const scallop = (i) => `M${(8 + i * 9.6).toFixed(1)} 13h9.6v10a4.8 4.8 0 0 1-9.6 0z`
const CAR =
  'M3.5 31V24.5Q3.5 20.5 7.5 19.8L19 18.2L28.5 10.6Q31 8.6 34.5 8.6H50Q54 8.6 57 11L67 18.6L84.5 20.8Q92.5 22 92.5 28V31.5Q92.5 34 90 34L84.5 34A9.5 9.5 0 0 0 65.5 34L30.5 34A9.5 9.5 0 0 0 11.5 34H6Q3.5 34 3.5 31ZM25.5 18.4H42V11.8H35Q32.6 11.8 30.8 13.4ZM45.4 18.4H61.6L54.6 13Q53 11.8 50.6 11.8H45.4Z' +
  'M68 33a7 7 0 1 0 14 0a7 7 0 1 0 -14 0zM72.4 33a2.6 2.6 0 1 1 5.2 0a2.6 2.6 0 1 1 -5.2 0zM14 33a7 7 0 1 0 14 0a7 7 0 1 0 -14 0zM18.4 33a2.6 2.6 0 1 1 5.2 0a2.6 2.6 0 1 1 -5.2 0z'

const DRAWING = `<path fill="${CREAM}" d="${[0, 2, 4].map(scallop).join('')}"/><path fill="${STRIPE}" d="${[1, 3].map(scallop).join('')}"/><g transform="translate(9.6 31.5) scale(.467)"><path fill="${CREAM}" fill-rule="evenodd" d="${CAR}"/></g>`

/** `corner`: rounded corners of the tile. `scale`: the drawing's size, for systems that cut the icon to their own shape */
const icon = ({ corner = 0, scale = 1 } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${corner}" fill="${GREEN}"/><g transform="translate(${32 - 32 * scale} ${32 - 32 * scale}) scale(${scale})">${DRAWING}</g></svg>`

const ROUNDED = icon({ corner: 14 })
const png = (svg, size) => sharp(Buffer.from(svg), { density: (72 * size) / 64 }).resize(size, size).png({ compressionLevel: 9, palette: true, quality: 100 }).toBuffer()

/** favicon.ico holding PNG pictures (header, one 16-byte entry per picture, the pictures) */
function ico(pictures) {
  const head = Buffer.alloc(6 + 16 * pictures.length)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(pictures.length, 4)
  let offset = head.length
  pictures.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i
    head.writeUInt8(size, at)
    head.writeUInt8(size, at + 1)
    head.writeUInt16LE(1, at + 4)
    head.writeUInt16LE(32, at + 6)
    head.writeUInt32LE(data.length, at + 8)
    head.writeUInt32LE(offset, at + 12)
    offset += data.length
  })
  return Buffer.concat([head, ...pictures.map((p) => p.data)])
}

const DIR = new URL('../public/icons/', import.meta.url)
const save = (name, data) => writeFile(new URL(name, DIR), data)

await save('icon.svg', `${ROUNDED}\n`)
await save('icon-192.png', await png(ROUNDED, 192))
await save('icon-512.png', await png(ROUNDED, 512))
// Android cuts this one to a circle or a squircle: green to the edge, the drawing inside the middle 80%
await save('manifest-icon-192.maskable.png', await png(icon({ scale: 0.82 }), 192))
await save('manifest-icon-512.maskable.png', await png(icon({ scale: 0.82 }), 512))
// iOS rounds the corners itself
await save('apple-icon-180.png', await png(icon({ scale: 0.92 }), 180))
await writeFile(new URL('../app/favicon.ico', import.meta.url), ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await sharp(await png(ROUNDED, size)).png({ palette: false }).toBuffer() })))))
