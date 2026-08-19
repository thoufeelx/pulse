'use client'

import Link from 'next/link'
import { Activity, History, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface SiteHeaderProps {
  backHref?: string
  showNewMonitor?: boolean
}

export function SiteHeader({ backHref, showNewMonitor = true }: SiteHeaderProps) {
  return (
    <header className="border-b border-border/60 bg-background/70 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-5">
          {backHref && (
            <Link
              href={backHref}
              className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
              Dashboard
            </Link>
          )}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-pulse-500 to-violet-600 flex items-center justify-center shadow-lg shadow-pulse-500/20 group-hover:shadow-pulse-500/40 transition-shadow">
              <Activity className="w-4 h-4 text-slate-950" />
            </div>
            <span className="text-lg font-bold tracking-tight">PULSE</span>
          </Link>
          <nav className="flex items-center gap-1">
            <Link
              href="/monitors"
              className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors"
            >
              <History className="w-4 h-4" />
              <span>Monitors</span>
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden md:inline text-xs text-muted-foreground">
            Keep watching. We&apos;ll handle the web.
          </span>
          {showNewMonitor && (
            <Button asChild size="sm" className="bg-pulse-500 hover:bg-pulse-400 text-slate-950 hover:text-slate-950 shadow-lg shadow-pulse-500/20">
              <Link href="/">
                <Plus className="w-4 h-4 mr-1.5" />New Monitor
              </Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
