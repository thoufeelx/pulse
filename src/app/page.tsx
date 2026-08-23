'use client'

import { useEffect, useState } from 'react'
import ScrollAnimation from '@/components/pulse/scroll-animation'
import HeroOverlay from '@/components/pulse/hero-overlay'
import LoadingScreen from '@/components/pulse/loading-screen'
import MobileLanding from '@/components/pulse/mobile-landing'

export default function HomePage() {
  const [isPortraitMobile, setIsPortraitMobile] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    const check = () => setIsPortraitMobile(window.innerHeight > window.innerWidth && window.innerWidth <= 720)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  if (!mounted) {
    return (
      <div style={{ minHeight: '100vh', background: '#000' }} />
    )
  }

  if (isPortraitMobile) {
    return <MobileLanding />
  }

  return (
    <>
      <ScrollAnimation />
      <HeroOverlay />
      <LoadingScreen />
    </>
  )
}