export const TOTAL_FRAMES = 258

export const CRITICAL_FRAMES = 48

// Legacy layout constant — kept so existing imports keep compiling.
export const FRAMES_PER_SHEET = 25

const FRAME_WIDTH = 1920
const FRAME_HEIGHT = 1080

interface SpriteMeta {
  totalFrames: number
  frameFiles: string[]
}

let spriteMeta: SpriteMeta | null = null

// ---------------------------------------------------------------------------
// Per-frame image cache.
//
// Frames used to live in eleven 9600×5400 sprite sheets (~200 MB decoded
// each). Chrome cannot keep bitmaps that big resident — it discards them and
// synchronously re-decodes on the next draw, freezing scrolling for hundreds
// of ms at every sheet boundary. Assets are now one file per frame: a ~8 MB
// bitmap that decodes in single-digit ms and stays GPU-resident. This cache
// just keeps a small LRU window of them around the scroll position.
// ---------------------------------------------------------------------------

interface Cell {
  img: HTMLImageElement
  loaded: boolean
}

const cache = new Map<number, Cell>()
const lruOrder: number[] = []
const MAX_RESIDENT_FRAMES = 20

let windowCenter = 0

const progressListeners = new Set<(ready: number) => void>()
let readyCount = 0

async function loadMetadata(): Promise<SpriteMeta> {
  if (spriteMeta) return spriteMeta
  const res = await fetch('/frames/sprite-metadata.json')
  if (!res.ok) throw new Error('Failed to load sprite metadata')
  const raw = await res.json()
  spriteMeta = { totalFrames: raw.totalFrames ?? TOTAL_FRAMES, frameFiles: raw.frameFiles ?? [] }
  return spriteMeta!
}

function frameUrl(frameIndex: number, files: string[]): string {
  const file = files[frameIndex] ?? `f/${String(frameIndex + 1).padStart(3, '0')}.webp`
  return `/frames/${file}`
}

function requestFrame(frameIndex: number, files: string[]): void {
  let cell = cache.get(frameIndex)
  if (!cell) {
    cell = { img: new Image(), loaded: false }
    cell.img.decoding = 'async'
    cell.img.onload = () => {
      cell!.loaded = true
      touchLru(frameIndex)
    }
    cell.img.src = frameUrl(frameIndex, files)
    cache.set(frameIndex, cell)
  }
}

function touchLru(frameIndex: number): void {
  const at = lruOrder.indexOf(frameIndex)
  if (at >= 0) lruOrder.splice(at, 1)
  lruOrder.push(frameIndex)
  while (lruOrder.length > MAX_RESIDENT_FRAMES) {
    const oldest = lruOrder.shift()
    if (oldest !== undefined && Math.abs(oldest - windowCenter) > 4) cache.delete(oldest)
  }
}

export function onFrameReady(listener: (ready: number) => void): () => void {
  progressListeners.add(listener)
  listener(readyCount)
  return () => progressListeners.delete(listener)
}

export function getReadyCount(): number {
  return readyCount
}

function notifyProgress(): void {
  readyCount++
  progressListeners.forEach((fn) => fn(readyCount))
}

/** Warm the first CRITICAL_FRAMES so the loading screen tracks real progress. */
export async function preloadCriticalFrames(onProgress?: (progress: number) => void): Promise<void> {
  const meta = await loadMetadata()
  for (let i = 0; i < CRITICAL_FRAMES; i++) {
    await new Promise<void>((resolve) => {
      const cell = { img: new Image(), loaded: false }
      cell.img.decoding = 'async'
      cell.img.onload = () => {
        cell.loaded = true
        resolve()
      }
      cell.img.onerror = () => resolve()
      cell.img.src = frameUrl(i, meta.frameFiles)
      cache.set(i, cell)
      touchLru(i)
    })
    notifyProgress()
    onProgress?.(readyCount)
  }
}

/**
 * Keep a frame-radius window loading around the scroll position and evict
 * what falls far outside it. `reach` is how far the current glide is from
 * its target — the faster we're flying, the wider the lead we queue.
 */
export async function ensureWindow(centerIndex: number, reachFrames: number): Promise<void> {
  windowCenter = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(centerIndex)))
  const meta = await loadMetadata()
  const behind = 3
  const ahead = 5 + Math.min(10, Math.ceil(reachFrames * 0.6))

  for (let k = windowCenter - behind; k <= windowCenter + ahead; k++) {
    if (k >= 0 && k < meta.totalFrames) requestFrame(k, meta.frameFiles)
  }

  const lo = windowCenter - behind - 12
  const hi = windowCenter + ahead + 24
  for (const idx of Array.from(cache.keys())) {
    if (idx < lo || idx > hi) {
      cache.delete(idx)
      const at = lruOrder.indexOf(idx)
      if (at >= 0) lruOrder.splice(at, 1)
    }
  }
}

export function getFrame(frameIndex: number): {
  draw: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => boolean
  width: number
  height: number
  complete: boolean
} | null {
  if (frameIndex < 0 || frameIndex >= TOTAL_FRAMES) return null

  const cell = cache.get(frameIndex)
  if (!cell?.loaded) return null
  touchLru(frameIndex)

  return {
    width: FRAME_WIDTH,
    height: FRAME_HEIGHT,
    complete: true,
    draw: (ctx, x, y, w, h): boolean => {
      try {
        ctx.drawImage(cell.img, x, y, w, h)
        return true
      } catch {
        return false
      }
    },
  }
}
