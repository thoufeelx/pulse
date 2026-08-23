import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Resilience Lab',
  description: 'Break our own storefront for real and watch Bright Data repair the collector — then verify the recovery, live.',
}

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children
}
