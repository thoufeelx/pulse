'use client'

import { useEffect, useRef } from 'react'
import { getFrame, preloadCriticalFrames, ensureSheetWindow, FRAMES_PER_SHEET } from '@/lib/frames'

const TOTAL_FRAMES = 258
const TRACK_HEIGHTS = 14
const MAX_DPR = 2.0

const SEG_B_P0 = 0.4
const SEG_B_P1 = 0.53
const SEG_B_F0 = 108
const SEG_B_F1 = 175

const BLEND_IN = 0.15
const BLEND_OUT = 0.85

const smooth = (t: number): number => t * t * (3 - 2 * t)

const frameFromProgress = (p: number): number => {
  if (p < SEG_B_P0) {
    return smooth(p / SEG_B_P0) * SEG_B_F0
  }
  if (p < SEG_B_P1) {
    return SEG_B_F0 + smooth((p - SEG_B_P0) / (SEG_B_P1 - SEG_B_P0)) * (SEG_B_F1 - SEG_B_F0)
  }
  const raw = SEG_B_F1 + smooth((p - SEG_B_P1) / (1 - SEG_B_P1)) * (TOTAL_FRAMES - 1 - SEG_B_F1)
  return Math.min(raw, TOTAL_FRAMES - 1)
}

interface SpriteFrame {
  draw: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => boolean
  width: number
  height: number
  complete: boolean
}

export default function ScrollAnimation() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null)
  const targetRef = useRef(0)
  const drawnRef = useRef(-1)
  const dirtyRef = useRef(true)
  const viewportRef = useRef({ w: 0, h: 0 })
  const lastPreloadRef = useRef(-1)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true })
    if (!ctx) return
    ctxRef.current = ctx

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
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

    void preloadCriticalFrames()

    const drawCover = (frame: SpriteFrame): boolean => {
      if (!frame.complete || frame.width === 0) return false
      return frame.draw(ctx, 0, 0, viewportRef.current.w, viewportRef.current.h)
    }

    const ensureFramesLoaded = (centerIndex: number) => {
      const centerSheet = Math.floor(centerIndex / FRAMES_PER_SHEET)
      if (centerSheet === lastPreloadRef.current) return
      lastPreloadRef.current = centerSheet
      // Windowed loading: current sheet ±1, everything else evicted — keeps
      // decoded memory bounded (~3 sheets max) instead of pinning all 11.
      void ensureSheetWindow(centerSheet, 1)
    }

    const render = () => {
      const t = targetRef.current
      if (!dirtyRef.current && Math.floor(t) === drawnRef.current && t - drawnRef.current < 0.005) return
      dirtyRef.current = false

      const i0 = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.floor(t)))
      const f0 = getFrame(i0)

      ensureFramesLoaded(i0)

      if (f0 && drawCover(f0)) {
        drawnRef.current = i0
        const frac = t - i0
        if (frac > BLEND_IN && frac < BLEND_OUT) {
          const f1 = getFrame(Math.min(i0 + 1, TOTAL_FRAMES - 1))
          if (f1 && f1.complete) {
            const eased = (frac - BLEND_IN) / (BLEND_OUT - BLEND_IN)
            const smoothEased = eased * eased * (3 - 2 * eased)
            ctx.globalAlpha = smoothEased
            drawCover(f1)
            ctx.globalAlpha = 1
          }
        }
      } else {
        const held = getFrame(Math.max(0, drawnRef.current))
        if (held) drawCover(held)
        else {
          ctx.fillStyle = '#000'
          ctx.fillRect(0, 0, viewportRef.current.w, viewportRef.current.h)
        }
        dirtyRef.current = true
      }
    }

    let maxScroll = document.documentElement.scrollHeight - window.innerHeight

    const updateTarget = () => {
      const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0
      targetRef.current = frameFromProgress(progress)
      dirtyRef.current = true
    }

    let renderRaf = 0
    const scheduleRender = () => {
      if (renderRaf) return
      renderRaf = requestAnimationFrame(() => {
        renderRaf = 0
        render()
        if (dirtyRef.current) scheduleRender()
      })
    }

    const kick = () => {
      dirtyRef.current = true
      scheduleRender()
    }

    let scrollRaf = 0
    const onScroll = () => {
      cancelAnimationFrame(scrollRaf)
      scrollRaf = requestAnimationFrame(() => {
        updateTarget()
        kick()
      })
    }

    const onResize = () => {
      resize()
      maxScroll = document.documentElement.scrollHeight - window.innerHeight
      updateTarget()
      kick()
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)

    updateTarget()
    kick()

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      cancelAnimationFrame(renderRaf)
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