'use client'

import { useEffect, useRef } from 'react'
import { getFrame, preloadAllFrames, preloadAround } from '@/lib/frames'

const TOTAL_FRAMES = 258
const TRACK_HEIGHTS = 14
// Drawing above 2x DPR doubles fill cost; 2.0 is the sweet spot for
// crisp frames on modern screens without killing fill rate.
const MAX_DPR = 2.0

// Frame 108-175 advances faster (compressed scroll range: 0.40 -> 0.53),
// synced with the problem chapter's on-screen window.
const SEG_B_P0 = 0.4
const SEG_B_P1 = 0.53
const SEG_B_F0 = 108
const SEG_B_F1 = 175

// Tighter blend window — reduces motion blur, keeps transitions crisp.
const BLEND_IN = 0.15
const BLEND_OUT = 0.85

// Each segment eases with smoothstep so velocity ramps in/out at chapter
// boundaries instead of jumping between three fixed speeds.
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

export default function ScrollAnimation() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null)
  const targetRef = useRef(0) // fractional frame index
  const drawnRef = useRef(-1) // last drawn integer frame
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

    // Idempotent: shares the cache with LoadingScreen; no-op once preloaded.
    void preloadAllFrames()

    // Aspect-true cover draw — stretching frames to an arbitrary viewport is
    // what produced the soft/blurry look on wide screens.
    const drawCover = (img: HTMLImageElement): boolean => {
      if (!img.complete || img.naturalWidth === 0) return false
      const iw = img.naturalWidth
      const ih = img.naturalHeight
      const vw = viewportRef.current.w
      const vh = viewportRef.current.h
      const scale = Math.max(vw / iw, vh / ih)
      const sw = vw / scale
      const sh = vh / scale
      ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, vw, vh)
      return true
    }

    // Scroll-aware priority preloading: load frames around current position
    const ensureFramesLoaded = (centerIndex: number) => {
      // Only re-preload if we've moved significantly
      if (Math.abs(centerIndex - lastPreloadRef.current) < 3) return
      lastPreloadRef.current = centerIndex
      void preloadAround(centerIndex, 6)
    }

    const render = () => {
      const t = targetRef.current
      if (!dirtyRef.current && Math.floor(t) === drawnRef.current && t - drawnRef.current < 0.005) return
      dirtyRef.current = false

      const i0 = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.floor(t)))
      const f0 = getFrame(i0)

      // Preload adjacent frames for smooth blending
      ensureFramesLoaded(i0)

      if (f0 && drawCover(f0)) {
        drawnRef.current = i0
        const frac = t - i0
        if (frac > BLEND_IN && frac < BLEND_OUT) {
          const f1 = getFrame(Math.min(i0 + 1, TOTAL_FRAMES - 1))
          if (f1 && f1.complete && f1.naturalWidth > 0) {
            const eased = (frac - BLEND_IN) / (BLEND_OUT - BLEND_IN)
            ctx.globalAlpha = eased * eased * (3 - 2 * eased)
            drawCover(f1)
            ctx.globalAlpha = 1
          }
        }
      } else {
        // Target not decoded yet — hold the last good frame instead of flickering.
        const held = getFrame(Math.max(0, drawnRef.current))
        if (held) drawCover(held)
        else {
          ctx.fillStyle = '#000'
          ctx.fillRect(0, 0, viewportRef.current.w, viewportRef.current.h)
        }
        dirtyRef.current = true // retry until the frame decodes
      }
    }

    const updateTarget = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      targetRef.current = frameFromProgress(progress)
      dirtyRef.current = true
    }

    // Render-on-demand: no permanent rAF loop burning battery while idle.
    // Use a single rAF that only runs when dirty, not a continuous loop.
    let renderRaf = 0
    const scheduleRender = () => {
      if (renderRaf) return
      renderRaf = requestAnimationFrame(() => {
        renderRaf = 0
        render()
        // If still dirty after render, schedule another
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
