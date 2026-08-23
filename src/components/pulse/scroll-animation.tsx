'use client'

import { useEffect, useRef } from 'react'
import { getFrame, preloadCriticalFrames, ensureWindow } from '@/lib/frames'

const TOTAL_FRAMES = 258
const TRACK_HEIGHTS = 14
const MAX_DPR = 2.0

// Exponential approach rate (per second). Higher = snappier, lower = floatier.
const SMOOTH_RATE = 9

const SEG_B_P0 = 0.4
const SEG_B_P1 = 0.53
const SEG_B_F0 = 108
const SEG_B_F1 = 175

// Crossfade nearly the whole fractional span so slow scrolling never snaps;
// tiny margins skip the second draw when the overlay would be invisible.
const BLEND_IN = 0.02
const BLEND_OUT = 0.98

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
  const smoothRef = useRef(0)
  const drawnRef = useRef(-1)
  const dirtyRef = useRef(true)
  const viewportRef = useRef({ w: 0, h: 0 })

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

    const ensureFramesLoaded = (centerIndex: number, reachFrames: number) => {
      // Frame-granular window: slices ahead of the glide are queued by
      // distance, everything far outside the flight path is evicted.
      ensureWindow(centerIndex, reachFrames)
    }

    const render = () => {
      const t = smoothRef.current
      if (!dirtyRef.current && Math.floor(t) === drawnRef.current && t - drawnRef.current < 0.005) return
      dirtyRef.current = false

      const i0 = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.floor(t)))
      const f0 = getFrame(i0)

      const reach = Math.abs(targetRef.current - t)
      ensureFramesLoaded(i0, reach)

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
      }
      // If the frame isn't decodable yet, draw NOTHING: the canvas keeps the
      // last painted picture. Painting a black rect here is what turned a
      // brief load miss into a visible black flash.
      else dirtyRef.current = true
    }

    let maxScroll = document.documentElement.scrollHeight - window.innerHeight

    const updateTarget = () => {
      const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0
      targetRef.current = frameFromProgress(progress)
    }

    // Continuous loop: eases the displayed frame toward the scroll-derived
    // target each tick, converting bursty wheel deltas into one glide.
    let raf = 0
    let prev = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000))
      prev = now

      const diff = targetRef.current - smoothRef.current
      if (Math.abs(diff) < 0.002) {
        if (smoothRef.current !== targetRef.current) {
          smoothRef.current = targetRef.current
          dirtyRef.current = true
        }
      } else {
        smoothRef.current += diff * (1 - Math.exp(-SMOOTH_RATE * dt))
        dirtyRef.current = true
      }

      render()
      raf = requestAnimationFrame(tick)
    }

    let scrollRaf = 0
    const onScroll = () => {
      if (scrollRaf) return
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0
        updateTarget()
      })
    }

    const onResize = () => {
      resize()
      maxScroll = document.documentElement.scrollHeight - window.innerHeight
      updateTarget()
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)

    updateTarget()
    // Start exactly on the target so a mid-page reload doesn't swoosh from 0.
    smoothRef.current = targetRef.current
    raf = requestAnimationFrame(tick)

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      cancelAnimationFrame(raf)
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