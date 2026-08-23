import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Healing Observatory',
  description: 'The complete audit trail — every break, every Bright Data repair, every verified recovery, straight from the production database.',
}

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children
}
