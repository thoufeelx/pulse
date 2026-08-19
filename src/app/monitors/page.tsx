'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { MonitorCard, MonitorCardSkeleton } from '@/components/pulse/monitor-card'
import { SiteHeader } from '@/components/pulse/site-header'
import { Activity, Plus } from 'lucide-react'

export default function MonitorsHistoryPage() {
  const router = useRouter()
  const [monitors, setMonitors] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState<string | null>(null)

  useEffect(() => { fetchMonitors() }, [])

  const fetchMonitors = async () => {
    try {
      const res = await fetch('/api/monitors')
      setMonitors(await res.json())
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this monitor? This cannot be undone.')) return
    setDeleting(id)
    try {
      await fetch(`/api/monitors/${id}`, { method: 'DELETE' })
      setMonitors(prev => prev.filter(m => m.id !== id))
    } catch (e) { alert('Failed to delete monitor') }
    finally { setDeleting(null) }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader backHref="/" />
        <main className="flex-1 px-6 py-8">
          <div className="max-w-6xl mx-auto">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[...Array(6)].map((_, i) => <MonitorCardSkeleton key={i} />)}
            </div>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader backHref="/" />

      <main className="flex-1 px-6 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8 flex items-end justify-between flex-wrap gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Your Monitors</h1>
              <p className="text-muted-foreground mt-1">Track and manage all your product price monitors</p>
            </div>
            <Button onClick={() => router.push('/')} size="sm" className="bg-pulse-500 hover:bg-pulse-400 text-slate-950 shadow-lg shadow-pulse-500/20">
              <Plus className="w-4 h-4 mr-2" />New Monitor
            </Button>
          </div>

          {monitors.length === 0 && (
            <div className="text-center py-16">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-pulse-500/20 to-violet-500/20 border border-pulse-500/25 flex items-center justify-center mx-auto mb-4">
                <Activity className="w-10 h-10 text-pulse-400" />
              </div>
              <h2 className="text-xl font-semibold mb-2">No monitors yet</h2>
              <p className="text-muted-foreground mb-6">Create your first monitor to start tracking prices</p>
              <Button onClick={() => router.push('/')} className="bg-pulse-500 hover:bg-pulse-400 text-slate-950 shadow-lg shadow-pulse-500/20">
                <Plus className="w-4 h-4 mr-2" />Create Monitor
              </Button>
            </div>
          )}

          {monitors.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {monitors.map((monitor: any) => (
                <MonitorCard
                  key={monitor.id}
                  monitor={monitor}
                  onView={() => router.push(`/monitor/${monitor.id}`)}
                  onDelete={() => handleDelete(monitor.id)}
                  onRun={() => router.push(`/monitor/${monitor.id}`)}
                  running={deleting === monitor.id}
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}