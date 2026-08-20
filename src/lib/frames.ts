const TOTAL_FRAMES = 258
const CONCURRENCY = 8

const frameUrl = (index: number) => `/api/frame/${index + 1}?v=6`

const cache: (HTMLImageElement | null)[] = new Array(TOTAL_FRAMES).fill(null)
let readyCount = 0
let preloadPromise: Promise<void> | null = null

export const getFrame = (index: number): HTMLImageElement | null => {
  if (index < 0 || index >= TOTAL_FRAMES) return null
  return cache[index]
}

export const preloadAllFrames = (onProgress?: (progress: number) => void): Promise<void> => {
  if (!preloadPromise) {
    preloadPromise = new Promise<void>((resolve) => {
      if (readyCount >= TOTAL_FRAMES) {
        onProgress?.(1)
        resolve()
        return
      }

      let next = 0
      let active = 0

      const tick = () => {
        while (active < CONCURRENCY && next < TOTAL_FRAMES) {
          const index = next
          next += 1
          active += 1
          const img = new Image()
          img.src = frameUrl(index)
          img.decoding = 'async'
          cache[index] = img
          img.decode()
            .catch(() => undefined)
            .finally(() => {
              readyCount += 1
              onProgress?.(readyCount / TOTAL_FRAMES)
              active -= 1
              if (readyCount >= TOTAL_FRAMES) resolve()
              else tick()
            })
        }
      }

      tick()
    })
  }
  return preloadPromise
}