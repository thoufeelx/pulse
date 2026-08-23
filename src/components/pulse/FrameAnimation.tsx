'use client'

import { useEffect, useRef, useState } from 'react'

const TOTAL_FRAMES = 258
const FRAME_DIR = '/enhanced-ui-webp/'
const TRACK_VH = 600
const MAX_DPR = 2

function frameUrl(index: number): string {
  return `${FRAME_DIR}ezgif-frame-${String(index).padStart(2, '0')}.webp`
}

export default function FrameAnimation() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null)
  const frameRef = useRef(0)
  const targetFrameRef = useRef(0)
  const framesRef = useRef<HTMLImageElement[]>([])
  const loadedRef = useRef(0)
  const rafRef = useRef<number>(0)
  const dprRef = useRef(1)
  const viewportRef = useRef({ w: 0, h: 0 })

  const [loadingPct, setLoadingPct] = useState(0)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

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
    }
    resize()

    const drawCover = (img: HTMLImageElement) => {
      if (!img.complete || img.naturalWidth === 0) return
      const iw = img.naturalWidth
      const ih = img.naturalHeight
      const vw = viewportRef.current.w
      const vh = viewportRef.current.h
      const scale = Math.max(vw / iw, vh / ih)
      const sw = vw / scale
      const sh = vh / scale
      ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, vw, vh)
    }

    const render = () => {
      const current = Math.floor(targetFrameRef.current)
      const img = framesRef.current[current]
      if (img) drawCover(img)
    }

    const animate = () => {
      render()
      rafRef.current = requestAnimationFrame(animate)
    }

    const maxScroll = document.documentElement.scrollHeight - window.innerHeight

    const onScroll = () => {
      const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0
      targetFrameRef.current = progress * (TOTAL_FRAMES - 1)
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
  }, [])

  useEffect(() => {
    let cancelled = false

    const loadFrames = async () => {
      const promises: Promise<void>[] = []

      for (let i = 0; i < TOTAL_FRAMES; i++) {
        const img = new Image()
        img.src = frameUrl(i)
        img.decoding = 'async'
        framesRef.current[i] = img

        const p = new Promise<void>((resolve) => {
          img.onload = () => {
            if (!cancelled) {
              loadedRef.current++
              setLoadingPct(Math.round((loadedRef.current / TOTAL_FRAMES) * 100))
              resolve()
            }
          }
          img.onerror = () => {
            if (!cancelled) {
              loadedRef.current++
              setLoadingPct(Math.round((loadedRef.current / TOTAL_FRAMES) * 100))
              resolve()
            }
          }
        })
        promises.push(p)
      }

      await Promise.all(promises)
      if (!cancelled) setIsLoading(false)
    }

    loadFrames()

    return () => { cancelled = true }
  }, [])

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