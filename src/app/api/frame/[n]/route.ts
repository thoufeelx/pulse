import { createReadStream, existsSync } from 'fs'
import { stat } from 'fs/promises'
import { Readable } from 'stream'
import path from 'path'

const FRAME_DIR = path.join(process.cwd(), 'enhanced-ui-webp')
const FRAME_OFFSET = 25 // first 25 frames deleted
const TOTAL_FRAMES = 233 // 258 - 25

export async function GET(
  _req: Request,
  { params }: { params: { n: string } }
) {
  const num = parseInt(params.n, 10)
  if (Number.isNaN(num) || num < 1 || num > TOTAL_FRAMES) {
    return new Response('Not found', { status: 404 })
  }

  // Map logical frame (1-233) to actual file (026-258)
  const actualFrameNum = num + FRAME_OFFSET
  const name = `ezgif-frame-${String(actualFrameNum).padStart(3, '0')}`
  const avif = path.join(FRAME_DIR, `${name}.avif`)
  const webp = path.join(FRAME_DIR, `${name}.webp`)
  const png = path.join(FRAME_DIR, `${name}.png`)
  const jpg = path.join(FRAME_DIR, `${name}.jpg`)
  const file = existsSync(avif) ? avif : existsSync(webp) ? webp : existsSync(png) ? png : existsSync(jpg) ? jpg : null
  if (!file) {
    return new Response('Not found', { status: 404 })
  }

  const info = await stat(file)
  const webStream = Readable.toWeb(createReadStream(file)) as unknown as ReadableStream

  const ext = file.split('.').pop()?.toLowerCase()
  const contentType = ext === 'avif' ? 'image/avif' : ext === 'webp' ? 'image/webp' : ext === 'png' ? 'image/png' : 'image/jpeg'

  return new Response(webStream, {
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(info.size),
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}