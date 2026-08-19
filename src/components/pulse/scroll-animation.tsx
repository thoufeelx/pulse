'use client'

import { useEffect, useRef, useState } from 'react'

const TOTAL_FRAMES = 258
const TRACK_HEIGHTS = 10
const frameUrl = (index: number) => `/api/frame/${index + 1}?v=6`
const PRELOAD_WINDOW = 12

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
  const frameRefs = useRef<(HTMLImageElement | null)[]>([])
  const frameStates = useRef<('empty' | 'loading' | 'ready')[]>([])
  const targetRef = useRef(0)
  const currentRef = useRef(0)
  const rafRef = useRef<number>(0)
  const viewportRef = useRef({ w: 0, h: 0 })

  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d', { willReadFrequently: false, alpha: false })
    if (!ctx) return

    frameRefs.current = new Array(TOTAL_FRAMES).fill(null)
    frameStates.current = new Array(TOTAL_FRAMES).fill('empty')

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      viewportRef.current.w = window.innerWidth
      viewportRef.current.h = window.innerHeight
      canvas.width = Math.round(viewportRef.current.w * dpr)
      canvas.height = Math.round(viewportRef.current.h * dpr)
      canvas.style.width = `${viewportRef.current.w}px`
      canvas.style.height = `${viewportRef.current.h}px`
      ctx.scale(dpr, dpr)
    }
    resize()
    window.addEventListener('resize', resize)

    const preload = async (index: number) => {
      if (index < 0 || index >= TOTAL_FRAMES) return
      if (frameStates.current[index] !== 'empty') return
      frameStates.current[index] = 'loading'
      const img = new Image()
      img.src = frameUrl(index)
      img.decoding = 'async'
      frameRefs.current[index] = img
      try {
        await img.decode()
        frameStates.current[index] = 'ready'
      } catch {
        frameStates.current[index] = 'empty'
        frameRefs.current[index] = null
      }
    }

    const ensureWindow = (center: number) => {
      const start = Math.max(0, center - PRELOAD_WINDOW)
      const end = Math.min(TOTAL_FRAMES - 1, center + PRELOAD_WINDOW)
      for (let i = start; i <= end; i++) {
        preload(i)
      }
    }

    ensureWindow(0)

    const render = () => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const target = targetRef.current
      const frame = frameRefs.current[target]
      const state = frameStates.current[target]

      if (frame && state === 'ready' && frame.complete) {
        ctx.drawImage(frame, 0, 0, viewportRef.current.w, viewportRef.current.h)
      } else if (currentRef.current !== target && frameRefs.current[currentRef.current]) {
        ctx.drawImage(frameRefs.current[currentRef.current]!, 0, 0, viewportRef.current.w, viewportRef.current.h)
      } else {
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, viewportRef.current.w, viewportRef.current.h)
      }
    }

    const updateTarget = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      const target = Math.min(TOTAL_FRAMES - 1, Math.round(frameFromProgress(progress)))

      if (target !== targetRef.current) {
        targetRef.current = target
        ensureWindow(target)
      }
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

    setLoaded(true)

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