export const TOTAL_FRAMES = 258

export const CRITICAL_FRAMES = 48

export const FRAMES_PER_SHEET = 25

const FRAME_WIDTH = 1920
const FRAME_HEIGHT = 1080
const SHEET_COLS = 5

interface SpriteSheetMeta {
  sheets: number
  framesPerSheet: number
  frameWidth: number
  frameHeight: number
  sheetWidth: number
  sheetHeight: number
  totalFrames: number
  sheetFiles: string[]
}

let spriteMeta: SpriteSheetMeta | null = null
const sheetCache: Map<number, HTMLImageElement> = new Map()
const sheetPromises: Map<number, Promise<HTMLImageElement>> = new Map()
const progressListeners = new Set<(ready: number) => void>()
let readyCount = 0

async function loadMetadata(): Promise<SpriteSheetMeta> {
  if (spriteMeta) return spriteMeta
  const res = await fetch('/frames/sprite-metadata.json')
  if (!res.ok) throw new Error('Failed to load sprite metadata')
  spriteMeta = await res.json()
  return spriteMeta!
}

function getSheetIndex(frameIndex: number): number {
  return Math.floor(frameIndex / FRAMES_PER_SHEET)
}

function getFramePosition(frameIndex: number): { col: number; row: number } {
  const localIndex = frameIndex % FRAMES_PER_SHEET
  return { col: localIndex % SHEET_COLS, row: Math.floor(localIndex / SHEET_COLS) }
}

function sheetUrl(sheetIndex: number): string {
  return `/frames/sprite-${String(sheetIndex + 1).padStart(2, '0')}.webp?v=2`
}

async function loadSheet(sheetIndex: number): Promise<HTMLImageElement> {
  const existing = sheetCache.get(sheetIndex)
  if (existing?.complete) return existing

  let promise = sheetPromises.get(sheetIndex)
  if (promise) return promise

  promise = (async () => {
    const img = new Image()
    img.src = sheetUrl(sheetIndex)
    img.decoding = 'async'
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error(`Failed to load sheet ${sheetIndex}`))
    })
    sheetCache.set(sheetIndex, img)
    sheetPromises.delete(sheetIndex)
    return img
  })()

  sheetPromises.set(sheetIndex, promise)
  return promise
}

function notifyProgress() {
  readyCount++
  progressListeners.forEach(fn => fn(readyCount))
}

export function onFrameReady(listener: (ready: number) => void): () => void {
  progressListeners.add(listener)
  listener(readyCount)
  return () => progressListeners.delete(listener)
}

export function getReadyCount(): number {
  return readyCount
}

export async function preloadCriticalFrames(onProgress?: (progress: number) => void): Promise<void> {
  await loadMetadata()
  const criticalSheets = Math.ceil(CRITICAL_FRAMES / FRAMES_PER_SHEET)

  for (let i = 0; i < criticalSheets; i++) {
    await loadSheet(i)
    notifyProgress()
    onProgress?.(readyCount)
  }
}

/**
 * Keep ONLY a small window of sprite sheets decoded around the current one.
 * Each sheet is 9600×5400 px (~207 MB decoded), so holding all 11 at once
 * exhausts GPU/memory and freezes the tab. Sheets outside the window are
 * dropped from the cache, letting the browser reclaim their bitmaps.
 */
export async function ensureSheetWindow(centerSheetIndex: number, radius = 1): Promise<void> {
  const meta = await loadMetadata()
  const lo = Math.max(0, centerSheetIndex - radius)
  const hi = Math.min(meta.sheets - 1, centerSheetIndex + radius)

  for (let i = lo; i <= hi; i++) {
    if (!sheetCache.get(i)?.complete && !sheetPromises.has(i)) void loadSheet(i)
  }
  for (const idx of Array.from(sheetCache.keys())) {
    if (idx < lo || idx > hi) sheetCache.delete(idx)
  }
}

export function getFrame(frameIndex: number): {
  draw: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => boolean
  width: number
  height: number
  complete: boolean
} | null {
  if (frameIndex < 0 || frameIndex >= TOTAL_FRAMES) return null

  const sheetIdx = getSheetIndex(frameIndex)
  const sheet = sheetCache.get(sheetIdx)
  if (!sheet?.complete) return null

  const { col, row } = getFramePosition(frameIndex)

  return {
    width: FRAME_WIDTH,
    height: FRAME_HEIGHT,
    complete: true,
    draw: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): boolean => {
      const sx = col * FRAME_WIDTH
      const sy = row * FRAME_HEIGHT
      try {
        ctx.drawImage(sheet, sx, sy, FRAME_WIDTH, FRAME_HEIGHT, x, y, w, h)
        return true
      } catch {
        return false
      }
    }
  }
}