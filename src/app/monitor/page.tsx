'use client'

import Link from 'next/link'
import { Activity, ArrowLeft, Package } from 'lucide-react'

export default function MonitorPage() {
  return (
    <div style={{ minHeight: '100vh', background: '#000', color: '#fff', fontFamily: 'var(--font-inter), "Inter", sans-serif' }}>
      {/* Header */}
      <header style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 clamp(16px, 4vw, 48px)',
        height: 64,
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        background: 'rgba(0,0,0,0.7)',
        backdropFilter: 'blur(12px)',
      }}>
        <Link href="/" style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          color: 'rgba(255,255,255,0.6)',
          fontSize: 14,
          textDecoration: 'none',
          transition: 'color .2s',
        }}>
          <ArrowLeft style={{ width: 16, height: 16 }} />
          Back to home
        </Link>
        <Link href="/" style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          textDecoration: 'none',
          color: '#fff',
        }}>
          <div style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            background: 'linear-gradient(135deg, #ff3b3b, #8b5cf6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Activity style={{ width: 16, height: 16, color: '#0c0f0d' }} />
          </div>
          <span style={{
            fontFamily: 'var(--font-poppins), "Poppins", sans-serif',
            fontWeight: 700,
            fontSize: 18,
            letterSpacing: '-0.3px',
          }}>PULSE</span>
        </Link>
      </header>

      {/* Center content */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: 'clamp(60px, 12vh, 140px)',
        paddingLeft: 24,
        paddingRight: 24,
        textAlign: 'center',
      }}>
        <div style={{
          fontFamily: 'var(--font-poppins), "Poppins", sans-serif',
          fontWeight: 700,
          fontSize: 'clamp(48px, 8vw, 96px)',
          letterSpacing: 'clamp(2px, 0.8vw, 8px)',
          color: '#fff',
          textTransform: 'uppercase',
          marginBottom: 'clamp(12px, 1.5vw, 20px)',
        }}>
          PULSE
        </div>
        <div style={{
          fontSize: 'clamp(16px, 1.8vw, 24px)',
          lineHeight: 1.5,
          color: 'rgba(255,255,255,0.6)',
          maxWidth: 400,
          fontWeight: 400,
        }}>
          Real time<br />price monitoring
        </div>
      </div>

      {/* Empty state */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: 'clamp(40px, 6vh, 80px)',
        paddingLeft: 24,
        paddingRight: 24,
      }}>
        <div style={{
          width: 56,
          height: 56,
          borderRadius: 14,
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 16,
        }}>
          <Package style={{ width: 24, height: 24, color: 'rgba(255,255,255,0.25)' }} />
        </div>
        <div style={{
          fontSize: 15,
          color: 'rgba(255,255,255,0.35)',
          fontWeight: 500,
        }}>
          No products have been added yet
        </div>
        <div style={{
          fontSize: 13,
          color: 'rgba(255,255,255,0.2)',
          marginTop: 8,
        }}>
          Search for a product to start monitoring prices
        </div>
      </div>
    </div>
  )
}
