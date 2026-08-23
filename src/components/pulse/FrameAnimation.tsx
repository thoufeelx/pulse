'use client'

import { useEffect, useRef, useState } from 'react'

const FRAMES_PER_SHEET = 25
const SHEET_COLS = 5
const FRAME_WIDTH = 1920
const FRAME_HEIGHT = 1080
const TRACK_VH = 600
const MAX_DPR = 2
const CRITICAL_FRAMES = 48 // first 2 sheets load immediately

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

export default function FrameAnimation() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null)
  const targetFrameRef = useRef(0)
  const drawnFrameRef = useRef(-1)
  const sheetCacheRef = useRef<Map<number, HTMLImageElement>>(new Map())
  const sheetLoadingRef = useRef<Set<number>>(new Set())
  const rafRef = useRef<number>(0)
  const dprRef = useRef(1)
  const viewportRef = useRef({ w: 0, h: 0 })
  const dirtyRef = useRef(true)

  const [loadingPct, setLoadingPct] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [meta, setMeta] = useState<SpriteSheetMeta | null>(null)

  // Load metadata first
  useEffect(() => {
    let cancelled = false
    fetch('/frames/sprite-metadata.json')
      .then(r => r.json())
      .then(data => {
        if (!cancelled) setMeta(data)
      })
    return () => { cancelled = true }
  }, [])

  // Preload critical sheets (first 2 = 50 frames)
  useEffect(() => {
    if (!meta) return
    const criticalSheets = Math.ceil(CRITICAL_FRAMES / FRAMES_PER_SHEET)
    let loaded = 0

    for (let i = 0; i < criticalSheets; i++) {
      const img = new Image()
      img.src = sheetUrl(i)
      img.decoding = 'async'
      sheetCacheRef.current.set(i, img)
      sheetLoadingRef.current.add(i)

      img.onload = () => {
        sheetLoadingRef.current.delete(i)
        loaded++
        setLoadingPct(Math.round((loaded / meta.sheets) * 100))
        if (loaded >= criticalSheets) {
          // Sheets beyond the critical set stream in lazily via the scroll
          // watcher below — preloading all 11 (~2 GB decoded) freezes tabs.
          setIsLoading(false)
        }
      }
      img.onerror = () => {
        sheetLoadingRef.current.delete(i)
        loaded++
        if (loaded >= criticalSheets) setIsLoading(false)
      }
    }
  }, [meta])

  // Scroll-driven render loop
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !meta) return

    const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true })
    if (!ctx) return
    ctxRef.current = ctx

    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
    dprRef.current = dpr

    const resize = () => {
      viewportRef.current.w = window.innerWidth
      viewportRef.current.h = window.innerHeight
      canvas.width = Math.round(viewportRef.current.w * dpr)
      canvas.height = Math.round(viewportRef.current.h * dpr)
      canvas.style.width = `${viewportRef.current.w}px`
      canvas.style.height = `${viewportRef.current.h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      dirtyRef.current = true
    }
    resize()

    const drawFrame = (frameIndex: number): boolean => {
      if (frameIndex < 0 || frameIndex >= meta.totalFrames) return false
      const sheetIdx = getSheetIndex(frameIndex)
      const sheet = sheetCacheRef.current.get(sheetIdx)
      if (!sheet?.complete) return false

      const { col, row } = getFramePosition(frameIndex)
      const vw = viewportRef.current.w
      const vh = viewportRef.current.h
      const sx = col * FRAME_WIDTH
      const sy = row * FRAME_HEIGHT

      ctx.drawImage(sheet, sx, sy, FRAME_WIDTH, FRAME_HEIGHT, 0, 0, vw, vh)
      return true
    }

    const animate = () => {
      const current = Math.floor(targetFrameRef.current)
      if (current !== drawnFrameRef.current && drawFrame(current)) {
        drawnFrameRef.current = current
      }
      dirtyRef.current = false
      rafRef.current = requestAnimationFrame(animate)
    }

    const maxScroll = document.documentElement.scrollHeight - window.innerHeight

    const onScroll = () => {
      const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0
      targetFrameRef.current = progress * (meta.totalFrames - 1)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', resize)

    animate()
    onScroll()

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', resize)
      cancelAnimationFrame(rafRef.current)
    }
  }, [meta])

  // Lazy-load sheets as user scrolls near them
  useEffect(() => {
    if (!meta) return
    let lastScrollFrame = -1

    const checkLoad = () => {
      const current = Math.floor(targetFrameRef.current)
      if (current === lastScrollFrame) return
      lastScrollFrame = current

      // Keep only ±1 sheet around the current position; evict the rest so
      // decoded memory stays bounded (~3 sheets max).
      const centerSheet = getSheetIndex(current)
      for (let i = Math.max(0, centerSheet - 1); i <= Math.min(meta.sheets - 1, centerSheet + 1); i++) {
        if (!sheetCacheRef.current.has(i) && !sheetLoadingRef.current.has(i)) {
          sheetLoadingRef.current.add(i)
          const img = new Image()
          img.src = sheetUrl(i)
          img.decoding = 'async'
          sheetCacheRef.current.set(i, img)
          img.onload = () => sheetLoadingRef.current.delete(i)
          img.onerror = () => {
            sheetCacheRef.current.delete(i)
            sheetLoadingRef.current.delete(i)
          }
        }
      }
      for (const idx of Array.from(sheetCacheRef.current.keys())) {
        if (idx < centerSheet - 1 || idx > centerSheet + 1) sheetCacheRef.current.delete(idx)
      }
    }

    const onScroll = () => {
      requestAnimationFrame(checkLoad)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [meta])

  return (
    <div style={{ height: `${TRACK_VH}vh`, position: 'relative', background: '#000' }}>
      <div style={{ position: 'sticky', top: 0, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <canvas
          ref={canvasRef}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            background: '#000',
          }}
          aria-hidden="true"
        />
        {isLoading && (
          <div style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.9)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 50,
            color: '#fff',
            fontFamily: 'system-ui, sans-serif',
            gap: 16,
          }}>
            <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: 4 }}>PULSE</div>
            <div style={{
              width: 'min(400px, 80vw)',
              height: 4,
              background: 'rgba(255,255,255,0.15)',
              borderRadius: 999,
              overflow: 'hidden',
            }}>
              <div style={{
                width: `${loadingPct}%`,
                height: '100%',
                background: '#ff3b3b',
                borderRadius: 999,
                transition: 'width 120ms ease-out',
              }} />
            </div>
            <div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 14, opacity: 0.7 }}>
              PREPARING FRAMES · {loadingPct}%
            </div>
          </div>
        )}
      </div>
    </div>
  )
}