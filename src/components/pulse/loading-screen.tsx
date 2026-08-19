'use client'

import { useEffect, useRef, useState } from 'react'

const TOTAL_FRAMES = 300
const frameUrl = (index: number) => `/api/frame/${index + 1}`

const MONO = "'Consolas', 'Menlo', 'Courier New', monospace"

const KEYFRAMES = `
@keyframes spider-blink {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.12; transform: scale(0.94); }
}
@keyframes loading-dots {
  0%, 20% { opacity: 0; }
  50% { opacity: 1; }
  100% { opacity: 0; }
}
`

export default function LoadingScreen() {
  const [hidden, setHidden] = useState(false)
  const [mounted, setMounted] = useState(true)
  const loadedRef = useRef(0)

  useEffect(() => {
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const img = new Image()
      img.onload = () => {
        loadedRef.current += 1
        if (loadedRef.current >= TOTAL_FRAMES) {
          setTimeout(() => setHidden(true), 500)
          setTimeout(() => setMounted(false), 1400)
        }
      }
      img.src = frameUrl(i)
    }
  }, [])

  if (!mounted) return null

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: '#000',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 30,
        transition: 'opacity 800ms ease',
        opacity: hidden ? 0 : 1,
      }}
    >
      <style>{KEYFRAMES}</style>

      <svg
        width="140"
        height="140"
        viewBox="0 0 200 200"
        style={{
          filter: 'drop-shadow(0 0 20px rgba(255,20,20,0.85))',
          animation: 'spider-blink 1.1s ease-in-out infinite',
        }}
      >
        <circle cx="100" cy="62" r="15" fill="#ff1a1a" />
        <ellipse cx="100" cy="104" rx="27" ry="36" fill="#ff1a1a" />
        <g stroke="#ff1a1a" strokeWidth="6" strokeLinecap="round" fill="none">
          <path d="M 80 88 Q 44 74 28 44" />
          <path d="M 120 88 Q 156 74 172 44" />
          <path d="M 77 100 Q 38 102 20 86" />
          <path d="M 123 100 Q 162 102 180 86" />
          <path d="M 80 114 Q 44 122 28 152" />
          <path d="M 120 114 Q 156 122 172 152" />
          <path d="M 84 124 Q 58 142 48 170" />
          <path d="M 116 124 Q 142 142 152 170" />
        </g>
        <circle cx="94" cy="60" r="3.5" fill="#000" />
        <circle cx="106" cy="60" r="3.5" fill="#000" />
      </svg>

      <div
        style={{
          fontFamily: MONO,
          color: '#ff2a2a',
          fontSize: 18,
          letterSpacing: 6,
          textShadow: '0 0 10px rgba(255,20,20,0.8)',
        }}
      >
        LOADING
        <span style={{ animation: 'loading-dots 1.2s infinite' }}>.</span>
        <span style={{ animation: 'loading-dots 1.2s infinite 0.2s' }}>.</span>
        <span style={{ animation: 'loading-dots 1.2s infinite 0.4s' }}>.</span>
      </div>
    </div>
  )
}