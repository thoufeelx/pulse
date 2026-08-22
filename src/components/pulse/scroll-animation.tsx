'use client'

import { useEffect, useRef } from 'react'
import { getFrame, preloadAllFrames } from '@/lib/frames'

const TOTAL_FRAMES = 258
const TRACK_HEIGHTS = 12

// Frame 108-175 advances faster (compressed scroll range: 0.42 -> 0.54)
const SEG_B_P0 = 0.42
const SEG_B_P1 = 0.54
const SEG_B_F0 = 108
const SEG_B_F1 = 175

const frameFromProgress = (p: number): number => {
  if (p < SEG_B_P0) {
    return (p / SEG_B_P0) * SEG_B_F0
  }
  if (p < SEG_B_P1) {
    return SEG_B_F0 + ((p - SEG_B_P0) / (SEG_B_P1 - SEG_B_P0)) * (SEG_B_F1 - SEG_B_F0)
  }
  const raw = SEG_B_F1 + ((p - SEG_B_P1) / (1 - SEG_B_P1)) * (TOTAL_FRAMES - 1 - SEG_B_F1)
  return Math.min(raw, TOTAL_FRAMES - 1)
}

export default function ScrollAnimation() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null)
  const targetRef = useRef(0)
  const currentRef = useRef(0)
  const rafRef = useRef<number>(0)
  const viewportRef = useRef({ w: 0, h: 0 })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d', { willReadFrequently: false, alpha: false })
    if (!ctx) return
    ctxRef.current = ctx

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      viewportRef.current.w = window.innerWidth
      viewportRef.current.h = window.innerHeight
      canvas.width = Math.round(viewportRef.current.w * dpr)
      canvas.height = Math.round(viewportRef.current.h * dpr)
      canvas.style.width = `${viewportRef.current.w}px`
      canvas.style.height = `${viewportRef.current.h}px`
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.scale(dpr, dpr)
    }
    resize()

    // Idempotent: shares the cache with LoadingScreen; no-op once preloaded.
    void preloadAllFrames()

    const render = () => {
      const c = ctxRef.current
      if (!c) return

      const target = targetRef.current
      const frame = getFrame(target)

      if (frame && frame.complete && frame.naturalWidth > 0) {
        c.drawImage(frame, 0, 0, viewportRef.current.w, viewportRef.current.h)
        currentRef.current = target
      } else if (currentRef.current !== target && getFrame(currentRef.current)) {
        const prev = getFrame(currentRef.current)!
        if (prev.complete && prev.naturalWidth > 0) {
          c.drawImage(prev, 0, 0, viewportRef.current.w, viewportRef.current.h)
        } else {
          c.fillStyle = '#000'
          c.fillRect(0, 0, viewportRef.current.w, viewportRef.current.h)
        }
      } else {
        c.fillStyle = '#000'
        c.fillRect(0, 0, viewportRef.current.w, viewportRef.current.h)
      }
    }

    const updateTarget = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      const target = Math.min(TOTAL_FRAMES - 1, Math.round(frameFromProgress(progress)))
      targetRef.current = target
    }

    const loop = () => {
      render()
      rafRef.current = requestAnimationFrame(loop)
    }

    let scrollRaf = 0
    const onScroll = () => {
      cancelAnimationFrame(scrollRaf)
      scrollRaf = requestAnimationFrame(updateTarget)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', resize)

    updateTarget()
    loop()

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', resize)
      cancelAnimationFrame(rafRef.current)
      cancelAnimationFrame(scrollRaf)
    }
  }, [])

  return (
    <div style={{ background: '#000', width: '100%', height: `${TRACK_HEIGHTS * 100}vh` }}>
      <canvas
        ref={canvasRef}
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
          background: '#000',
        }}
        aria-hidden="true"
      />
    </div>
  )
}