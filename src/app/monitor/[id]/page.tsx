'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { SourceHealth } from '@/components/pulse/source-health'
import { PriceDisplay } from '@/components/pulse/price-display'
import { PriceChart } from '@/components/pulse/price-chart'
import { CalendarView } from '@/components/pulse/calendar-view'
import { AlertForm } from '@/components/pulse/alert-form'
import Link from 'next/link'
import { Activity, ArrowLeft, RefreshCw, Loader2, ChevronDown, ChevronUp, History, Zap, Shield, ExternalLink, Clock, Tag } from 'lucide-react'
import { cn, timeAgo, formatPrice } from '@/lib/utils'

export default function MonitorDetailPage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string

  const [monitor, setMonitor] = useState<any>(null)
  const [history, setHistory] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState<string | null>(null)
  const [runError, setRunError] = useState<string | null>(null)
  const [historyRange, setHistoryRange] = useState('30d')
  const [showSpecs, setShowSpecs] = useState(false)

  useEffect(() => { fetchMonitor(); fetchHistory() }, [id])
  useEffect(() => { fetchHistory() }, [historyRange])

  const fetchMonitor = async () => {
    try {
      const res = await fetch(`/api/monitors/${id}`)
      if (!res.ok) throw new Error('Monitor not found')
      setMonitor(await res.json())
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  const fetchHistory = async () => {
    try {
      const res = await fetch(`/api/monitors/${id}/history?range=${historyRange}`)
      setHistory(await res.json())
    } catch (e) { console.error(e) }
  }

  const handleRunSource = async (sourceId: string) => {
    setRunning(sourceId)
    setRunError(null)
    try {
      const res = await fetch(`/api/monitors/${id}/run`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceId }),
      })
      const result = await res.json()
      if (result.errors?.length > 0) setRunError(result.errors[0])
      await fetchMonitor()
      await fetchHistory()
    } catch (e) { setRunError(e instanceof Error ? e.message : 'Failed to run') }
    finally { setRunning(null) }
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-pulse-400" /></div>

  if (!monitor) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4">
      <p className="text-muted-foreground">Monitor not found</p>
      <Button variant="outline" onClick={() => router.push('/')}><ArrowLeft className="w-4 h-4 mr-1" />Back</Button>
    </div>
  )

  const sources = monitor.monitor_sources || []
  const allObs = sources.flatMap((s: any) => s.price_observations || [])
  const sortedObs = [...allObs].sort((a: any, b: any) => new Date(b.observed_at).getTime() - new Date(a.observed_at).getTime())
  const latestObs = sortedObs[0]
  const avgHealth = sources.length ? Math.round(sources.reduce((a: number, s: any) => a + (s.health_score || 0), 0) / sources.length) : 0
  const healthyCount = sources.filter((s: any) => s.status === 'HEALTHY' || s.status === 'RECOVERED').length

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-border/60 bg-background/70 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => router.push('/')}><ArrowLeft className="w-4 h-4 mr-1" />Dashboard</Button>
            <Link href="/monitors" className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors">
              <History className="w-4 h-4" />
              <span>Monitors</span>
            </Link>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-pulse-500 to-violet-600 flex items-center justify-center shadow-lg shadow-pulse-500/20">
                <Activity className="w-4 h-4 text-slate-950" />
              </div>
              <span className="text-lg font-bold tracking-tight">PULSE</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant={monitor.is_active ? 'success' : 'secondary'} className="flex items-center gap-1">
              {monitor.is_active ? <Zap className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
              {monitor.is_active ? 'Active' : 'Paused'}
            </Badge>
            <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-emerald-500 to-pulse-500" style={{ width: `${avgHealth}%` }} />
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 px-6 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Card className="overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-pulse-500 to-pulse-400" />
                <CardHeader className="pb-4 relative z-10">
                  <div className="flex items-start gap-6">
                    <div className="w-24 h-24 rounded-xl bg-muted flex items-center justify-center shrink-0 overflow-hidden relative">
                      {monitor.products?.image_url ? (
                        <img src={monitor.products.image_url} alt={monitor.products.name} className="w-full h-full object-cover" />
                      ) : <Activity className="w-12 h-12 text-muted-foreground" />}
                      <Badge variant="outline" className="absolute bottom-2 right-2 text-xs">{monitor.country}</Badge>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h1 className="text-2xl font-bold mb-1">{monitor.products?.name}</h1>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                        <span>{monitor.products?.brand}</span>
                        {monitor.products?.model && <><span>·</span><span>{monitor.products.model}</span></>}
                      </div>
                      {monitor.product_variants && (
                        <div className="flex items-center gap-2 flex-wrap">
                          {[monitor.product_variants.storage, monitor.product_variants.color].filter(Boolean).map((p: string) => (
                            <Badge key={p} variant="outline" className="text-xs h-5 px-2">{p}</Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {monitor.products?.description && <p className="text-muted-foreground">{monitor.products.description}</p>}

                  {latestObs?.product_url && (
                    <a href={latestObs.product_url} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-pulse-500 hover:bg-pulse-400 text-slate-950 text-sm font-medium transition-colors shadow-lg shadow-pulse-500/20">
                      <ExternalLink className="w-4 h-4" />Buy on {latestObs.source || sources[0]?.source_name || 'store'}
                    </a>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-3 rounded-lg bg-muted/30">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                        <Shield className="w-3 h-3" /> Source Health
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-emerald-500 to-pulse-500" style={{ width: `${avgHealth}%` }} />
                        </div>
                        <span className="font-mono text-sm font-medium text-muted-foreground w-10 text-right">{avgHealth}%</span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">{healthyCount}/{sources.length} sources healthy</div>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/30">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                        <Tag className="w-3 h-3" /> Frequency
                      </div>
                      <div className="font-medium">{monitor.frequency_minutes} min</div>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/30">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                        <Clock className="w-3 h-3" /> Created
                      </div>
                      <div className="font-medium">{timeAgo(monitor.created_at)}</div>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/30">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                        <ExternalLink className="w-3 h-3" /> Alerts
                      </div>
                      <div className="font-medium">{(monitor.alerts || []).length} active</div>
                    </div>
                  </div>

                  {monitor.products?.specifications && (
                    <Card>
                      <CardHeader className="pb-2">
                        <button onClick={() => setShowSpecs(!showSpecs)} className="flex items-center justify-between w-full">
                          <CardTitle className="text-sm">Specifications</CardTitle>
                          {showSpecs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </CardHeader>
                      {showSpecs && (
                        <CardContent>
                          <dl className="grid grid-cols-2 gap-3">
                            {Object.entries(monitor.products.specifications).map(([key, value]) => (
                              <div key={key}>
                                <dt className="text-xs text-muted-foreground capitalize">{key}</dt>
                                <dd className="text-sm font-medium">{String(value)}</dd>
                              </div>
                            ))}
                          </dl>
                        </CardContent>
                      )}
                    </Card>
                  )}

                  <Card>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">Price Overview</CardTitle>
                        <div className="flex gap-1">
                          {['7d', '30d', '90d', 'all'].map(range => (
                            <button key={range} onClick={() => setHistoryRange(range)} className={cn('px-2 py-1 rounded text-xs font-medium transition-colors', historyRange === range ? 'bg-pulse-500/15 text-pulse-300' : 'text-muted-foreground hover:bg-muted')}>
                              {range === 'all' ? 'All' : range}
                            </button>
                          ))}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-3 gap-4">
                        <PriceDisplay price={history?.summary?.currentPrice ?? null} currency={history?.summary?.currency} label="Current" size="sm" showChange={false} />
                        <PriceDisplay price={history?.summary?.lowestPrice ?? null} currency={history?.summary?.currency} label="Lowest" size="sm" showChange={false} />
                        <PriceDisplay price={history?.summary?.currentPrice != null && history?.summary?.lowestPrice != null ? history.summary.currentPrice - history.summary.lowestPrice : null} currency={history?.summary?.currency} label="Change" size="sm" showChange={false} />
                      </div>
                      {latestObs && <div className="mt-4 pt-4 border-t text-sm text-muted-foreground">Last checked: {timeAgo(latestObs.observed_at)}</div>}
                  {monitor.next_run_at && <div className="text-xs text-muted-foreground">Next automatic check: {new Date(monitor.next_run_at).toLocaleString()}</div>}
                    </CardContent>
                  </Card>

                  <PriceChart data={history?.prices || []} currency={history?.summary?.currency} />
                  <CalendarView data={history?.calendar || []} currency={history?.summary?.currency} />

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Zap className="w-4 h-4" /> Sources & Actions
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {runError && (
                        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300 flex items-center gap-2">
                          <Activity className="w-4 h-4 text-red-400" />
                          {runError}
                        </div>
                      )}
                      {sources.map((source: any) => (
                        <div key={source.id} className="space-y-3 p-4 rounded-lg bg-muted/30 border border-border">
                          <SourceHealth sourceName={source.source_name} sourceType={source.source_type} status={source.status} healthScore={source.health_score} lastRunAt={source.last_run_at} lastSuccessAt={source.last_success_at} lastFailureAt={source.last_failure_at} lastHealedAt={source.last_healed_at} healingAttempts={source.healing_attempts} lastObservation={source.price_observations?.[0] ? { price: Number(source.price_observations[0].price), currency: source.price_observations[0].currency, availability: source.price_observations[0].availability, observedAt: source.price_observations[0].observed_at, validationStatus: source.price_observations[0].validation_status } : null} />
                          <Button variant="outline" size="sm" onClick={() => handleRunSource(source.id)} disabled={running === source.id} className="w-full sm:w-auto">
                            {running === source.id ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Running...</> : <><RefreshCw className="w-4 h-4 mr-2" />Run now</>}
                          </Button>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-6">
              <AlertForm monitorId={id} currentPrice={history?.summary?.currentPrice ?? undefined} currency={history?.summary?.currency} />
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Shield className="w-4 h-4" /> Monitor Details
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Created</span><span>{timeAgo(monitor.created_at)}</span></div>
                  <Separator />
                  <div className="flex justify-between"><span className="text-muted-foreground">Frequency</span><span>{monitor.frequency_minutes} minutes</span></div>
                  <Separator />
                  <div className="flex justify-between"><span className="text-muted-foreground">Country</span><span>{monitor.country}</span></div>
                  <Separator />
                  <div className="flex justify-between"><span className="text-muted-foreground">Alerts</span><span>{(monitor.alerts || []).length}</span></div>
                  <Separator />
                  <div className="flex justify-between"><span className="text-muted-foreground">Sources</span><span>{sources.length}</span></div>
                  <Separator />
                  <div className="flex justify-between"><span className="text-muted-foreground">Total Checks</span><span>{allObs.length}</span></div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}