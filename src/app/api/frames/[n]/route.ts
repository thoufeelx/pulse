import { createReadStream, existsSync } from 'fs'
import { stat } from 'fs/promises'
import { Readable } from 'stream'
import path from 'path'

const FRAMES_DIR = path.join(process.cwd(), 'public/frames')

export async function GET(
  _req: Request,
  { params }: { params: { n: string } }
) {
  const name = params.n

  // Handle sprite metadata
  if (name === 'sprite-metadata.json') {
    const file = path.join(FRAMES_DIR, 'sprite-metadata.json')
    if (!existsSync(file)) {
      return new Response('Not found', { status: 404 })
    }
    const info = await stat(file)
    const webStream = Readable.toWeb(createReadStream(file)) as unknown as ReadableStream
    return new Response(webStream, {
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': String(info.size),
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  }

  // Handle sprite sheets
  if (name.startsWith('sprite-') && name.endsWith('.webp')) {
    const file = path.join(FRAMES_DIR, name)
    if (!existsSync(file)) {
      return new Response('Not found', { status: 404 })
    }
    const info = await stat(file)
    const webStream = Readable.toWeb(createReadStream(file)) as unknown as ReadableStream
    return new Response(webStream, {
      headers: {
        'Content-Type': 'image/webp',
        'Content-Length': String(info.size),
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  }

  return new Response('Not found', { status: 404 })
}