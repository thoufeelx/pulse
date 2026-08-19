'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Activity, ArrowLeft, RefreshCw, Loader2, Trash2, Eye, ExternalLink, ChevronRight } from 'lucide-react'
import { cn, timeAgo, formatPrice } from '@/lib/utils'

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
    if (!confirm('Delete this monitor?')) return
    setDeleting(id)
    try {
      await fetch(`/api/monitors/${id}`, { method: 'DELETE' })
      setMonitors(prev => prev.filter(m => m.id !== id))
    } catch (e) { alert('Failed to delete') }
    finally { setDeleting(null) }
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-pulse-600" /></div>

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-border bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => router.push('/')}><ArrowLeft className="w-4 h-4 mr-1" />Home</Button>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-pulse-600 flex items-center justify-center"><Activity className="w-4 h-4 text-white" /></div>
              <span className="text-lg font-semibold tracking-tight">PULSE</span>
            </div>
          </div>
          <Button onClick={() => router.push('/create')} size="sm" className="bg-pulse-600 hover:bg-pulse-700">
            <Activity className="w-4 h-4 mr-2" />New Monitor
          </Button>
        </div>
      </header>

      <main className="flex-1 px-6 py-8">
        <div className="max-w-5xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold tracking-tight">Your Monitors</h1>
            <p className="text-muted-foreground mt-1">Track and manage all your product price monitors</p>
          </div>

          {monitors.length === 0 && (
            <div className="text-center py-16">
              <div className="w-20 h-20 rounded-2xl bg-pulse-100 flex items-center justify-center mx-auto mb-4">
                <Activity className="w-10 h-10 text-pulse-600" />
              </div>
              <h2 className="text-xl font-semibold mb-2">No monitors yet</h2>
              <p className="text-muted-foreground mb-6">Create your first monitor to start tracking prices</p>
              <Button onClick={() => router.push('/create')} className="bg-pulse-600 hover:bg-pulse-700">
                <Activity className="w-4 h-4 mr-2" />Create Monitor
              </Button>
            </div>
          )}

          {monitors.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {monitors.map((monitor: any) => {
                const sources = monitor.monitor_sources || []
                const allObs = sources.flatMap((s: any) => s.price_observations || [])
                const latestObs = [...allObs].sort((a: any, b: any) => new Date(b.observed_at).getTime() - new Date(a.observed_at).getTime())[0]
                const sourceTypes = sources.map((s: any) => s.source_type).join(', ')

                return (
                  <Card key={monitor.id} className="group hover:border-pulse-300 transition-colors">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-lg truncate pr-4">{monitor.products?.name}</h3>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                            <span>{monitor.products?.brand}</span>
                            {monitor.products?.model && <><span>·</span><span>{monitor.products.model}</span></>}
                            {monitor.product_variants && (
                              <>
                                <span>·</span>
                                <span>{[monitor.product_variants.storage, monitor.product_variants.color].filter(Boolean).join(' / ') || 'Any'}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <Badge variant={monitor.is_active ? 'success' : 'secondary'}>{monitor.is_active ? 'Active' : 'Paused'}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3 pb-0">
                      {latestObs && (
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-muted-foreground">Last check</span>
                          <span className="text-sm font-medium">{timeAgo(latestObs.observed_at)}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Sources</span>
                        <span className="text-sm font-medium text-muted-foreground">{sourceTypes || '—'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Frequency</span>
                        <span className="text-sm font-medium text-muted-foreground">{monitor.frequency_minutes} min</span>
                      </div>
                      {latestObs && (
                        <div className="flex items-center justify-between pt-2 border-t">
                          <span className="text-sm text-muted-foreground">Current price</span>
                          <span className="text-lg font-bold">{formatPrice(Number(latestObs.price), latestObs.currency)}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2 pt-2">
                        <Button variant="outline" size="sm" className="flex-1" onClick={() => router.push(`/monitor/${monitor.id}`)}>
                          <Eye className="w-4 h-4 mr-1" />View Details
                        </Button>
                        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handleDelete(monitor.id) }} disabled={deleting === monitor.id}>
                          {deleting === monitor.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}