import ScrollAnimation from '@/components/pulse/scroll-animation'
import HeroOverlay from '@/components/pulse/hero-overlay'
import LoadingScreen from '@/components/pulse/loading-screen'

export default function HomePage() {
  return (
    <>
      <ScrollAnimation />
      <HeroOverlay />
      <LoadingScreen />
    </>
  )
}