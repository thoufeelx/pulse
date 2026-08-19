'use client'

import Link from 'next/link'
import { ProductSearch } from '@/components/pulse/product-search'
import { Activity, History } from 'lucide-react'

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-border bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-pulse-600 flex items-center justify-center">
                <Activity className="w-4 h-4 text-white" />
              </div>
              <span className="text-lg font-semibold tracking-tight">PULSE</span>
            </div>
            <nav className="flex items-center gap-2">
              <Link href="/monitors" className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors">
                <History className="w-4 h-4" />
                <span>Monitors</span>
              </Link>
            </nav>
          </div>
          <div className="text-sm text-muted-foreground">
            Keep watching. We&apos;ll handle the web.
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16">
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold tracking-tight mb-3">
            What do you want to monitor?
          </h1>
          <p className="text-muted-foreground text-lg max-w-md mx-auto">
            Track product prices across multiple sources.
            We&apos;ll alert you when prices drop.
          </p>
        </div>

        <ProductSearch />
      </main>

      <footer className="border-t border-border py-6 px-6">
        <div className="max-w-5xl mx-auto flex items-center justify-between text-xs text-muted-foreground">
          <span>PULSE v0.1.0</span>
          <span>Powered by Bright Data</span>
        </div>
      </footer>
    </div>
  )
}