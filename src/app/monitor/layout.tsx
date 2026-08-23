import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Search & Monitor',
  description: 'Search any product across Amazon, Flipkart and the open web — live Bright Data listings, verified before they count.',
}

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children
}
