'use client'

import { StoreLab } from '@/components/lab/store-lab'

/**
 * Resilience Lab — PULSE Mart experience.
 *
 * One room: break the real markup of our own demo storefront and watch Bright
 * Data repair it for real. (The Amazon/Flipkart extraction rig remains available
 * in code at components/lab/retailer-lab.tsx but is intentionally not surfaced.)
 */
export default function LabPage() {
  return (
    <>
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px clamp(20px,3vw,48px)',
          background: 'rgba(5,6,7,0.82)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
        }}
      >
        <button
          onClick={() => (window.location.href = '/')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.16)',
            borderRadius: 999,
            color: 'rgba(255,255,255,0.85)',
            font: '600 13px var(--font-inter), Inter, sans-serif',
            padding: '8px 18px',
            cursor: 'pointer',
            transition: 'all .25s',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#ff3b3b'; e.currentTarget.style.color = '#fff' }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.16)'; e.currentTarget.style.color = 'rgba(255,255,255,0.85)' }}
        >
          ← Back to Home
        </button>
        <div
          onClick={() => (window.location.href = '/')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 9,
            cursor: 'pointer',
            fontFamily: "var(--font-poppins),'Poppins',sans-serif",
            fontWeight: 700,
            fontSize: 17,
            letterSpacing: '.4px',
          }}
        >
          <span
            style={{
              width: 26,
              height: 26,
              border: '1.5px solid #fff',
              borderRadius: 7,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 11,
            }}
          >
            ::
          </span>
          <span>
            PUL<span style={{ color: '#ff3b3b' }}>SE</span>
          </span>
        </div>
      </header>
      <StoreLab />
    </>
  )
}
