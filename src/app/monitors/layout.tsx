import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'My Monitors',
  description: 'Every product PULSE is watching — live trust signals, source health and price history.',
}

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children
}
