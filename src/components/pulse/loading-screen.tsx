'use client'

import { useEffect, useState } from 'react'
import { preloadCriticalFrames, preloadAllFrames } from '@/lib/frames'

const FALLBACK_MS = 15000

const KEYFRAMES = `
@keyframes pulse-blink {
  0%, 100% { color: #fff; }
  50% { color: #ff3b3b; }
}
`

export default function LoadingScreen() {
  const [hidden, setHidden] = useState(false)
  const [mounted, setMounted] = useState(true)

  useEffect(() => {
    let finished = false

    const finish = () => {
      if (finished) return
      finished = true
      setHidden(true)
      setTimeout(() => setMounted(false), 900)
    }

    const fallback = setTimeout(finish, FALLBACK_MS)
    // Reveal as soon as the intro segment is decoded; the remaining frames
    // stream in behind the animation while the user starts scrolling.
    void preloadCriticalFrames().then(() => {
      void preloadAllFrames()
      setTimeout(finish, 300)
    })

    return () => clearTimeout(fallback)
  }, [])

  if (!mounted) return null

  return (
    <div
      data-testid="loading-screen"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: '#000',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'opacity 800ms ease',
        opacity: hidden ? 0 : 1,
      }}
    >
      <style>{KEYFRAMES}</style>
      <span
        style={{
          fontFamily: 'var(--font-poppins), Poppins, sans-serif',
          fontWeight: 600,
          fontSize: 16,
          letterSpacing: 6,
          animation: 'pulse-blink 1.4s ease-in-out infinite',
        }}
      >
        PULSE
      </span>
    </div>
  )
}