import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'How It Works',
  description: 'Seven steps between a broken web page and a number you can trust — collect, validate, detect, heal, re-run, verify, trust.',
}

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children
}
