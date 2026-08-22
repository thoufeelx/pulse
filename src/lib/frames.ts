const TOTAL_FRAMES = 258
const CONCURRENCY = 20

// Frames revealed during the loading gate (intro segment). The rest stream in
// in the background while the user watches the opening — the canvas already
// falls back to the last decoded frame, so late frames are invisible.
export const CRITICAL_FRAMES = 48

const frameUrl = (index: number) => `/api/frame/${index + 1}?v=7`

const cache: (HTMLImageElement | null)[] = new Array(TOTAL_FRAMES).fill(null)
const pending = new Map<number, Promise<boolean>>()
let readyCount = 0

function loadFrame(index: number, onProgress?: (progress: number) => void): Promise<boolean> {
  const existing = pending.get(index)
  if (existing) return existing
  const task = new Promise<boolean>((resolve) => {
    const img = new Image()
    img.src = frameUrl(index)
    img.decoding = 'async'
    img.fetchPriority = index < CRITICAL_FRAMES ? 'high' : 'low'
    cache[index] = img
    img.decode()
      .catch(() => undefined)
      .finally(() => {
        pending.delete(index)
        readyCount += 1
        onProgress?.(readyCount / TOTAL_FRAMES)
        resolve(true)
      })
  })
  pending.set(index, task)
  return task
}

function pump(indices: number[], onProgress?: (progress: number) => void): Promise<void> {
  return new Promise((resolve) => {
    let next = 0
    let active = 0
    const tick = () => {
      if (next >= indices.length && active === 0) {
        resolve()
        return
      }
      while (active < CONCURRENCY && next < indices.length) {
        const index = indices[next]
        next += 1
        active += 1
        void loadFrame(index, onProgress).finally(() => {
          active -= 1
          tick()
        })
      }
    }
    tick()
  })
}

const unloaded = (count: number) =>
  Array.from({ length: count }, (_, i) => i).filter((i) => {
    const img = cache[i]
    return !img || !img.complete
  })

// Preload frames around a specific index (for scroll-aware loading)
export function preloadAround(index: number, radius = 8, onProgress?: (progress: number) => void): Promise<void> {
  const start = Math.max(0, index - radius)
  const end = Math.min(TOTAL_FRAMES - 1, index + radius)
  const indices = Array.from({ length: end - start + 1 }, (_, i) => start + i)
  return pump(unloadedIndices(indices), onProgress)
}

function unloadedIndices(indices: number[]): number[] {
  return indices.filter((i) => {
    const img = cache[i]
    return !img || !img.complete
  })
}

export function preloadCriticalFrames(onProgress?: (progress: number) => void): Promise<void> {
  return pump(unloaded(CRITICAL_FRAMES), onProgress)
}

export const preloadAllFrames = (onProgress?: (progress: number) => void): Promise<void> =>
  pump(unloaded(TOTAL_FRAMES), onProgress)

export const getFrame = (index: number): HTMLImageElement | null => {
  if (index < 0 || index >= TOTAL_FRAMES) return null
  return cache[index]
}
