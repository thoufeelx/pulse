/**
 * One-time asset tool: splits the 11 giant sprite sheets (9600×5400, ~200 MB
 * decoded each) into 258 per-frame WebPs (1920×1080, tens of KB encoded).
 *
 * Why: browsers cannot keep ~200 MB bitmaps resident — Chrome discards them
 * under memory pressure and synchronously re-decodes on the next draw, which
 * froze scrolling for hundreds of ms at every sheet boundary. Per-frame assets
 * decode in single-digit ms and only the frames near the scroll position ever
 * load.
 *
 * Usage: node scripts/split-sprite-sheets.mjs
 */
import sharp from 'sharp'
import { readdirSync } from 'node:fs'
import { mkdir, writeFile, rm } from 'node:fs/promises'
import path from 'node:path'

const ROOT = path.resolve(process.cwd(), 'public/frames')
const OUT = path.join(ROOT, 'f')
const FRAME_W = 1920
const FRAME_H = 1080
const COLS = 5
const ROWS = 5

async function main() {
  await mkdir(OUT, { recursive: true })
  const sheets = readdirSync(ROOT).filter((f) => /^sprite-\d+\.webp$/.test(f)).sort()
  const frameFiles = []
  let frameIndex = 0

  for (const sheet of sheets) {
    const src = path.join(ROOT, sheet)
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (frameIndex >= 258) break
        const name = `f/${String(frameIndex + 1).padStart(3, '0')}.webp`
        // sharp pipelines are single-use — build a fresh one per frame.
        await sharp(src)
          .extract({ left: col * FRAME_W, top: row * FRAME_H, width: FRAME_W, height: FRAME_H })
          .webp({ quality: 80 })
          .toFile(path.join(OUT, path.basename(name)))
        frameFiles.push(name)
        frameIndex++
      }
    }
    console.log(`split ${sheet} -> frames ${frameIndex - 24}..${frameIndex}`)
  }

  const metadata = {
    mode: 'per-frame',
    totalFrames: frameFiles.length,
    frameWidth: FRAME_W,
    frameHeight: FRAME_H,
    frameFiles,
    // Legacy fields kept so older deployments' cached readers still resolve.
    sheets: Math.ceil(frameFiles.length / (COLS * ROWS)),
    framesPerSheet: COLS * ROWS,
    sheetWidth: FRAME_W * COLS,
    sheetHeight: FRAME_H * ROWS,
    sheetFiles: sheets,
  }
  await writeFile(path.join(ROOT, 'sprite-metadata.json'), JSON.stringify(metadata))

  for (const sheet of sheets) {
    await rm(path.join(ROOT, sheet))
  }
  console.log(`done: ${frameFiles.length} frames, sheets removed`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
