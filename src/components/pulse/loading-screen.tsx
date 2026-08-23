'use client'

import { useEffect, useState } from 'react'
import { CRITICAL_FRAMES, onFrameReady, preloadCriticalFrames } from '@/lib/frames'

const FALLBACK_MS = 20000

const KEYFRAMES = `
@keyframes pulse-blink {
  0%, 100% { color: #fff; }
  50% { color: #ff3b3b; }
}
@keyframes ecg-dash {
  0% { stroke-dashoffset: 220; }
  100% { stroke-dashoffset: -220; }
}
@keyframes ecg-dot {
  0%, 100% { opacity: 0.25; }
  50% { opacity: 1; }
}
`

export default function LoadingScreen() {
  const [hidden, setHidden] = useState(false)
  const [mounted, setMounted] = useState(true)
  const [ready, setReady] = useState(0)

  useEffect(() => {
    let finished = false

    const finish = () => {
      if (finished) return
      finished = true
      setHidden(true)
      setTimeout(() => setMounted(false), 800)
    }

    const fallback = setTimeout(finish, FALLBACK_MS)
    const off = onFrameReady((count) => {
      setReady(count)
      if (count >= CRITICAL_FRAMES) {
        // No full preload here — sheets stream in around the scroll position
        // via ensureSheetWindow; preloading all 11 freezes the tab.
        setTimeout(finish, 350)
      }
    })
    void preloadCriticalFrames()

    return () => {
      clearTimeout(fallback)
      off()
    }
  }, [])

  if (!mounted) return null

  const pct = Math.min(100, Math.round((ready / CRITICAL_FRAMES) * 100))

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
        transition: 'opacity 700ms ease',
        opacity: hidden ? 0 : 1,
        pointerEvents: 'none',
      }}
    >
      <style>{KEYFRAMES}</style>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26, width: 'min(320px, 72vw)' }}>
        <span
          style={{
            fontFamily: 'var(--font-poppins), Poppins, sans-serif',
            fontWeight: 700,
            fontSize: 20,
            letterSpacing: 10,
            animation: 'pulse-blink 1.4s ease-in-out infinite',
          }}
        >
          PULSE
        </span>

        <svg width="220" height="36" viewBox="0 0 220 36" fill="none" aria-hidden="true">
          <path
            d="M0 18 H60 L72 18 L80 6 L92 30 L102 12 L110 18 H220"
            stroke="#ff3b3b"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              strokeDasharray: 110,
              animation: 'ecg-dash 1.6s linear infinite',
              filter: 'drop-shadow(0 0 6px rgba(255,59,59,0.55))',
            }}
          />
        </svg>

        <div
          aria-hidden="true"
          style={{
            width: '100%',
            height: 2,
            background: 'rgba(255,255,255,0.1)',
            borderRadius: 999,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${pct}%`,
              height: '100%',
              background: 'linear-gradient(90deg, #ff3b3b, #ff7a7a)',
              borderRadius: 999,
              transition: 'width 240ms ease-out',
              boxShadow: '0 0 12px rgba(255,59,59,0.6)',
            }}
          />
        </div>

        <span
          data-testid="load-progress"
          style={{
            fontFamily: "ui-monospace,'SF Mono',Menlo,Consolas,monospace",
            fontSize: 10,
            letterSpacing: 3,
            color: 'rgba(255,255,255,0.45)',
            animation: 'ecg-dot 1.8s ease-in-out infinite',
          }}
        >
          PREPARING LIVE FEED · {pct}%
        </span>
      </div>
    </div>
  )
}