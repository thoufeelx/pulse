'use client'

import { ProductSearch } from '@/components/pulse/product-search'
import { SiteHeader } from '@/components/pulse/site-header'

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader showNewMonitor={false} />

      <main className="flex-1 flex flex-col items-center px-6 py-14">
        <div className="text-center mb-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-pulse-500/30 bg-pulse-500/10 text-pulse-300 text-xs font-medium mb-6 animate-fade-in">
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" /></svg>
            Self-healing price monitoring
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">
            What do you want to{' '}
            <span className="bg-gradient-to-r from-pulse-400 to-violet-400 bg-clip-text text-transparent">monitor?</span>
          </h1>
          <p className="text-muted-foreground text-lg max-w-md mx-auto">
            Find any product across Amazon, Flipkart, Croma &amp; more — then track its price every day. We&apos;ll alert you when it drops.
          </p>
        </div>

        <ProductSearch />
      </main>

      <footer className="border-t border-border/60 py-6 px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between text-xs text-muted-foreground">
          <span>PULSE v0.1.0</span>
          <span>Powered by Bright Data</span>
        </div>
      </footer>
    </div>
  )
}
