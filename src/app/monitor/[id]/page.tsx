'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { SourceHealth } from '@/components/pulse/source-health'
import { PriceDisplay } from '@/components/pulse/price-display'
import { PriceChart } from '@/components/pulse/price-chart'
import { CalendarView } from '@/components/pulse/calendar-view'
import { AlertForm } from '@/components/pulse/alert-form'
import { HealingTimeline } from '@/components/pulse/healing-timeline'
import { Activity, ArrowLeft, RefreshCw, Loader2, ChevronDown, ChevronUp, History, Zap, Shield, ShieldCheck, Wrench, ExternalLink, Clock, Tag, TrendingDown, TrendingUp, Minus } from 'lucide-react'
import { cn, timeAgo, formatPrice } from '@/lib/utils'

interface ObservationRow {
  observed_at: string
  validation_status: string
  price: number
  currency: string
  availability: string
  product_url?: string
  source?: string
}

interface HealingRow {
  id: string
  trigger_reason: string
  status: string | null
  repair_approved: boolean | null
  verification_result: string | null
  started_at: string | null
  completed_at: string | null
  created_at: string
}

interface SourceDetail {
  id: string
  source_name: string
  source_type: string
  target_url?: string
  status: string
  health_score: number
  last_run_at: string | null
  last_success_at: string | null
  last_failure_at: string | null
  last_healed_at: string | null
  healing_attempts: number
  price_observations?: ObservationRow[]
  healing_events?: HealingRow[]
}

interface ProductDetail {
  name: string
  brand?: string | null
  model?: string | null
  description?: string | null
  image_url?: string | null
  specifications?: Record<string, unknown> | null
}

interface MonitorDetail {
  id: string
  is_active: boolean
  frequency_minutes: number
  created_at: string
  next_run_at?: string | null
  country: string
  alerts?: unknown[]
  products?: ProductDetail
  product_variants?: { storage?: string | null; color?: string | null } | null
  monitor_sources?: SourceDetail[]
}

interface PricePoint {
  date: string
  price: number
  currency: string
  source: string
}

interface CalendarEntryLocal {
  date: string
  price: number
  currency: string
  count: number
}

interface HistoryData {
  summary?: { currentPrice?: number; lowestPrice?: number; currency?: string }
  prices?: PricePoint[]
  calendar?: CalendarEntryLocal[]
}

export default function MonitorDetailPage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string

  const [monitor, setMonitor] = useState<MonitorDetail | null>(null)
  const [history, setHistory] = useState<HistoryData | null>(null)
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState<string | null>(null)
  const [healingSource, setHealingSource] = useState<string | null>(null)
  const [runError, setRunError] = useState<string | null>(null)
  const [historyRange, setHistoryRange] = useState('30d')
  const [showSpecs, setShowSpecs] = useState(false)

  useEffect(() => { fetchMonitor(); fetchHistory() }, [id])
  useEffect(() => { fetchHistory() }, [historyRange])

  const fetchMonitor = async () => {
    try {
      const res = await fetch(`/api/monitors/${id}`)
      if (!res.ok) throw new Error('Monitor not found')
      const data: MonitorDetail = await res.json()
      setMonitor(data)
      return data
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
    return null
  }

  const fetchHistory = async () => {
    try {
      const res = await fetch(`/api/monitors/${id}/history?range=${historyRange}`)
      setHistory(await res.json())
    } catch (e) { console.error(e) }
  }

  const watchHealing = async (sourceId: string) => {
    setHealingSource(sourceId)
    setRunError(null)
    const deadline = Date.now() + 8 * 60 * 1000
    try {
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 5000))
        // Every tick re-reads the truth from Supabase — badges, timeline and
        // observations update live while Bright Data repairs the collector.
        const fresh = await fetchMonitor()
        if (!fresh) break
        const src = (fresh.monitor_sources ?? []).find((s) => s.id === sourceId)
        if (!src || (src.status !== 'HEALING' && src.status !== 'VERIFYING')) break
      }
      await fetchHistory()
    } finally {
      setHealingSource(null)
    }
  }

  const handleRunSource = async (sourceId: string) => {
    setRunning(sourceId)
    setRunError(null)
    let healingTriggered = false
    try {
      const res = await fetch(`/api/monitors/${id}/run`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceId }),
      })
      const result = await res.json()
      healingTriggered = Boolean(result.healingTriggered)
      // A triggered heal is not an error — it's the product working. The raw
      // validation failure stays in the healing timeline; here we switch to a
      // live watch instead of pinning a scary red banner.
      if (!healingTriggered && result.errors?.length > 0) setRunError(result.errors[0])
    } catch (e) {
      setRunError(e instanceof Error ? e.message : 'Failed to run')
    } finally {
      // The run wrote its outcome to Supabase — re-read everything from the
      // database so Last Checked / Last Success / observations all refresh,
      // even when the request itself failed or timed out.
      await Promise.allSettled([fetchMonitor(), fetchHistory()])
      setRunning(null)
    }
    if (healingTriggered) void watchHealing(sourceId)
  }

  if (loading) return (
    <div className="md-loading">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <Loader2 className="md-spin" />
    </div>
  )

  if (!monitor) return (
    <div className="md-loading">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <p className="md-notfound">Monitor not found</p>
      <button className="md-btn-ghost" onClick={() => router.push('/')}><ArrowLeft className="md-icon-sm" />Back</button>
    </div>
  )

  const sources: SourceDetail[] = monitor.monitor_sources ?? []
  const allObs: ObservationRow[] = sources.flatMap((s) => s.price_observations || [])
  const sortedObs = [...allObs].sort((a, b) => new Date(b.observed_at).getTime() - new Date(a.observed_at).getTime())
  const latestObs = sortedObs[0]
  const avgHealth = sources.length ? Math.round(sources.reduce((a, s) => a + (s.health_score || 0), 0) / sources.length) : 0
  const healthyCount = sources.filter((s) => s.status === 'HEALTHY' || s.status === 'RECOVERED').length

  // Trust signals — computed from real data only
  const healingEvents = sources.flatMap((s) => (s.healing_events || []).map((e) => ({ ...e, source_name: s.source_name })))
  const healedRecent7d = healingEvents.filter((e) => e.verification_result === 'VERIFIED' && Date.now() - Date.parse(e.created_at) < 7 * 86400000)
  const verifiedObs = allObs.filter((o) => o.validation_status === 'VERIFIED')
  const uptimePct = allObs.length ? Math.round((verifiedObs.length / allObs.length) * 100) : null

  const currentPrice = history?.summary?.currentPrice ?? null
  const lowestPrice = history?.summary?.lowestPrice ?? null
  const change = currentPrice != null && lowestPrice != null ? currentPrice - lowestPrice : null

  return (
    <div className="md-root">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      <div className="md-bg" aria-hidden="true">
        <img src="/last.webp" alt="" draggable={false} />
        <div className="md-bg-veil" />
      </div>

      <header className="md-header">
        <div className="md-header-left">
          <Link href="/" className="md-word">PULSE</Link>
          <Link href="/monitors" className="md-monitors-link">
            <History className="md-icon-sm" />
            Monitors
          </Link>
        </div>
        <div className="md-header-right">
          <span className={cn('md-status', monitor.is_active ? 'md-status-on' : 'md-status-off')}>
            {monitor.is_active ? <Zap className="md-icon-xs" /> : <Clock className="md-icon-xs" />}
            {monitor.is_active ? 'Active' : 'Paused'}
          </span>
          <Link href="/" className="md-home">
            <ArrowLeft className="md-icon-sm" />
            Back to home
          </Link>
        </div>
      </header>

      <main className="md-main">
        <div className="md-hero">
          <div className="md-eyebrow">| &nbsp;PRICE MONITOR&nbsp; |</div>
          <h1 className="md-title">{monitor.products?.name}</h1>
          <div className="md-subtitle">
            {monitor.products?.brand}
            {monitor.products?.model && <> · {monitor.products.model}</>}
            {monitor.product_variants && (
              <> · {[monitor.product_variants.storage, monitor.product_variants.color].filter(Boolean).join(' / ')}</>
            )}
          </div>
        </div>

        {healingSource && (
          <div className="md-error md-healing">
            <Loader2 className="md-icon-sm md-spin" />
            Healing engaged — Bright Data is repairing the collector. Watching for the verified value…
          </div>
        )}
        {!healingSource && runError && (
          <div className="md-error">
            <Activity className="md-icon-sm" />
            {runError}
          </div>
        )}

        {/* Trust signals — every value derived from the live database */}
        <div className="md-trust">
          <div className={cn('md-trust-item', latestObs?.validation_status === 'VERIFIED' ? 'md-trust-ok' : 'md-trust-warn')}>
            <ShieldCheck className="md-icon-sm" />
            {latestObs ? (
              latestObs.validation_status === 'VERIFIED'
                ? <>Verified data · last verified {timeAgo(latestObs.observed_at)}</>
                : <>Latest reading {latestObs.validation_status?.toLowerCase()} · pending verification</>
            ) : (
              <>Awaiting first check</>
            )}
          </div>
          <div className={cn('md-trust-item', healedRecent7d.length > 0 ? 'md-trust-heal' : '')}>
            <Wrench className="md-icon-sm" />
            {healedRecent7d.length > 0
              ? <>Auto-healed {healedRecent7d.length}× in last 7 days</>
              : healingEvents.length > 0
                ? <>{healingEvents.length} heal event{healingEvents.length === 1 ? '' : 's'} on record</>
                : <>No breaks detected yet</>}
          </div>
          {uptimePct != null && (
            <div className="md-trust-item">
              <Activity className="md-icon-sm" />
              {uptimePct}% of checks passed validation ({allObs.length} total)
            </div>
          )}
          <Link href="/observatory" className="md-trust-link">
            Full audit trail →
          </Link>
        </div>

        <div className="md-grid">
          <div className="md-col-main">
            {/* Product summary */}
            <div className="md-panel">
              <div className="md-panel-head">
                <div className="md-panel-title">
                  <span className="md-panel-dot" />
                  Summary
                </div>
                <div className="md-health">
                  <div className="md-health-bar">
                    <div className="md-health-fill" style={{ width: `${avgHealth}%` }} />
                  </div>
                  <span className="md-health-num">{avgHealth}%</span>
                  <span className="md-health-label">source health · {healthyCount}/{sources.length} healthy</span>
                </div>
              </div>

              <div className="md-summary-body">
                <div className="md-product-img">
                  <Activity className="md-icon-lg md-img-fallback" />
                  {monitor.products?.image_url && (
                    <img
                      src={monitor.products.image_url.replace(/\\$/, '')}
                      alt={monitor.products.name}
                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
                    />
                  )}
                </div>
                <div className="md-product-info">
                  {monitor.products?.description && <p className="md-desc">{monitor.products.description}</p>}
                  <div className="md-stats">
                    <div className="md-stat">
                      <div className="md-stat-label"><Tag className="md-icon-xs" />Frequency</div>
                      <div className="md-stat-val">{monitor.frequency_minutes} min</div>
                    </div>
                    <div className="md-stat">
                      <div className="md-stat-label"><Clock className="md-icon-xs" />Created</div>
                      <div className="md-stat-val">{timeAgo(monitor.created_at)}</div>
                    </div>
                    <div className="md-stat">
                      <div className="md-stat-label"><Shield className="md-icon-xs" />Alerts</div>
                      <div className="md-stat-val">{(monitor.alerts || []).length} active</div>
                    </div>
                  </div>
                  {(() => {
                    const buyUrl = latestObs?.product_url
                      || sources[0]?.target_url
                      || `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(monitor.products?.name || '')}`
                    const buyLabel = latestObs?.source || sources[0]?.source_name || 'store'
                    return (
                      <a href={buyUrl} target="_blank" rel="noopener noreferrer" className="md-buy">
                        <ExternalLink className="md-icon-sm" />
                        Buy on {buyLabel}
                      </a>
                    )
                  })()}
                </div>
              </div>
            </div>

            {/* Price overview */}
            <div className="md-panel">
              <div className="md-panel-head">
                <div className="md-panel-title">
                  <span className="md-panel-dot" />
                  Price Overview
                </div>
                <div className="md-ranges">
                  {['7d', '30d', '90d', 'all'].map(range => (
                    <button key={range} onClick={() => setHistoryRange(range)} className={cn('md-range', historyRange === range && 'md-range-on')}>
                      {range === 'all' ? 'All' : range}
                    </button>
                  ))}
                </div>
              </div>

              <div className="md-price-row">
                <PriceDisplay price={currentPrice} currency={history?.summary?.currency} label="Current" size="sm" showChange={false} />
                <PriceDisplay price={lowestPrice} currency={history?.summary?.currency} label="Lowest" size="sm" showChange={false} />
                <div className="md-change">
                  <div className="md-stat-label">
                    {change != null && (change > 0 ? <TrendingUp className="md-icon-xs md-red" /> : change < 0 ? <TrendingDown className="md-icon-xs md-green" /> : <Minus className="md-icon-xs" />)}
                    Change
                  </div>
                  <div className={cn('md-stat-val', change != null && (change > 0 ? 'md-red' : change < 0 ? 'md-green' : ''))}>
                    {change != null ? formatPrice(change, history?.summary?.currency) : '—'}
                  </div>
                </div>
              </div>
              <div className="md-last-check">
                {latestObs ? `Last checked ${timeAgo(latestObs.observed_at)}` : 'No checks yet'}
                {monitor.next_run_at && <> · next automatic check {new Date(monitor.next_run_at).toLocaleString()}</>}
              </div>
            </div>

            <PriceChart data={history?.prices || []} currency={history?.summary?.currency} />
            <CalendarView data={history?.calendar || []} currency={history?.summary?.currency} />

            {/* Specifications */}
            {monitor.products?.specifications && (
              <div className="md-panel">
                <button onClick={() => setShowSpecs(!showSpecs)} className="md-panel-head md-panel-toggle">
                  <div className="md-panel-title">
                    <span className="md-panel-dot" />
                    Specifications
                  </div>
                  {showSpecs ? <ChevronUp className="md-icon-sm" /> : <ChevronDown className="md-icon-sm" />}
                </button>
                {showSpecs && (
                  <dl className="md-specs">
                    {Object.entries(monitor.products.specifications).map(([key, value]) => (
                      <div key={key} className="md-spec">
                        <dt className="md-spec-key">{key}</dt>
                        <dd className="md-spec-val">{String(value)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            )}

            {/* Healing timeline — real events from healing_events table */}
            <div className="md-panel">
              <div className="md-panel-head">
                <div className="md-panel-title">
                  <span className="md-panel-dot" />
                  Self-Healing Timeline
                </div>
                {healingEvents.length > 0 && (
                  <span className="md-heal-count">{healingEvents.length} event{healingEvents.length === 1 ? '' : 's'}</span>
                )}
              </div>
              <HealingTimeline events={healingEvents} />
            </div>

            {/* Sources & Actions */}
            <div className="md-panel">
              <div className="md-panel-head">
                <div className="md-panel-title">
                  <span className="md-panel-dot" />
                  Sources &amp; Actions
                </div>
              </div>
              <div className="md-sources">
                {sources.map((source) => (
                  <div key={source.id} className="md-source">
                    <SourceHealth sourceName={source.source_name} sourceType={source.source_type} status={source.status} healthScore={source.health_score} lastRunAt={source.last_run_at} lastSuccessAt={source.last_success_at} lastFailureAt={source.last_failure_at} lastHealedAt={source.last_healed_at} healingAttempts={source.healing_attempts} lastObservation={source.price_observations?.[0] ? { price: Number(source.price_observations[0].price), currency: source.price_observations[0].currency, availability: source.price_observations[0].availability, observedAt: source.price_observations[0].observed_at, validationStatus: source.price_observations[0].validation_status } : null} />
                    <button className="md-btn-run" onClick={() => handleRunSource(source.id)} disabled={running === source.id || healingSource === source.id}>
                      {running === source.id
                        ? <><Loader2 className="md-spin" />Running...</>
                        : healingSource === source.id
                          ? <><Loader2 className="md-spin" />Healing...</>
                          : <><RefreshCw className="md-icon-sm" />Run now</>}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="md-col-side">
            <AlertForm monitorId={id} currentPrice={currentPrice ?? undefined} currency={history?.summary?.currency} />

            <div className="md-panel">
              <div className="md-panel-head">
                <div className="md-panel-title">
                  <span className="md-panel-dot" />
                  Monitor Details
                </div>
              </div>
              <div className="md-details">
                <div className="md-detail"><span>Created</span><span>{timeAgo(monitor.created_at)}</span></div>
                <div className="md-detail"><span>Frequency</span><span>{monitor.frequency_minutes} minutes</span></div>
                <div className="md-detail"><span>Country</span><span>{monitor.country}</span></div>
                <div className="md-detail"><span>Alerts</span><span>{(monitor.alerts || []).length}</span></div>
                <div className="md-detail"><span>Sources</span><span>{sources.length}</span></div>
                <div className="md-detail"><span>Total Checks</span><span>{allObs.length}</span></div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

const CSS = `
.md-root{
  --md-red:#ff3b3b;
  position:relative;
  min-height:100vh;
  background:#000;
  color:#fff;
  font-family:var(--font-inter),'Inter',sans-serif;
  overflow-x:hidden;
}
.md-bg{
  position:fixed;
  inset:0;
  z-index:0;
  pointer-events:none;
}
.md-bg img{
  width:100%;
  height:100%;
  object-fit:cover;
  object-position:center;
}
.md-bg-veil{
  position:absolute;
  inset:0;
  background:
    radial-gradient(ellipse 90% 70% at 50% 30%, transparent 0%, rgba(0,0,0,0.55) 75%, #000 100%),
    linear-gradient(to bottom, rgba(0,0,0,0.78), rgba(0,0,0,0.68) 40%, rgba(0,0,0,0.92) 100%);
}
.md-header{
  position:relative;
  z-index:20;
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:16px;
  flex-wrap:wrap;
  padding:clamp(18px,2.2vw,30px) clamp(24px,4vw,64px);
}
.md-header-left{display:flex;align-items:center;gap:clamp(14px,1.4vw,22px);}
.md-header-right{display:flex;align-items:center;gap:clamp(10px,1vw,16px);}
.md-word{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:700;
  font-size:clamp(16px,1.3vw,22px);
  letter-spacing:.6px;
  color:#fff;
  text-decoration:none;
}
.md-monitors-link{
  display:flex;
  align-items:center;
  gap:6px;
  font-size:clamp(12.5px,0.9vw,14.5px);
  color:rgba(255,255,255,0.6);
  text-decoration:none;
  padding:clamp(6px,0.5vw,8px) clamp(10px,0.9vw,14px);
  border-radius:999px;
  border:1px solid rgba(255,255,255,0.1);
  transition:color .3s, border-color .3s, background .3s;
}
.md-monitors-link:hover{color:#fff;border-color:rgba(255,59,59,0.5);background:rgba(255,59,59,0.1);}
.md-status{
  display:inline-flex;
  align-items:center;
  gap:6px;
  font-size:clamp(11px,0.8vw,13px);
  font-weight:600;
  letter-spacing:.06em;
  text-transform:uppercase;
  padding:clamp(6px,0.5vw,8px) clamp(11px,0.9vw,15px);
  border-radius:999px;
  border:1px solid;
}
.md-status-on{color:#4ade80;border-color:rgba(74,222,128,0.4);background:rgba(74,222,128,0.08);}
.md-status-off{color:rgba(255,255,255,0.5);border-color:rgba(255,255,255,0.15);background:rgba(255,255,255,0.05);}
.md-home{
  display:flex;
  align-items:center;
  gap:8px;
  font-size:clamp(12.5px,0.9vw,15px);
  color:rgba(255,255,255,0.72);
  text-decoration:none;
  border:1px solid rgba(255,255,255,0.14);
  border-radius:999px;
  padding:clamp(7px,0.6vw,10px) clamp(14px,1.2vw,20px);
  background:rgba(255,255,255,0.05);
  backdrop-filter:blur(10px);
  transition:background .3s cubic-bezier(.22,1,.36,1), border-color .3s cubic-bezier(.22,1,.36,1), color .3s;
}
.md-home:hover{background:rgba(255,59,59,0.12);border-color:rgba(255,59,59,0.5);color:#fff;}
.md-main{
  position:relative;
  z-index:10;
  max-width:1240px;
  margin:0 auto;
  padding:clamp(20px,3vh,44px) clamp(20px,4vw,48px) clamp(60px,8vh,110px);
}
.md-hero{
  text-align:center;
  margin-bottom:clamp(28px,3.5vw,48px);
}
.md-eyebrow{
  font-size:clamp(10px,0.78vw,13px);
  letter-spacing:clamp(2.5px,0.2vw,4px);
  color:var(--md-red);
  border-top:1px solid rgba(255,59,59,0.6);
  border-bottom:1px solid rgba(255,59,59,0.6);
  display:inline-block;
  padding:clamp(5px,0.4vw,8px) 0;
  margin-bottom:clamp(14px,1.4vw,20px);
}
.md-title{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:700;
  font-size:clamp(26px,4vw,56px);
  line-height:1.08;
  letter-spacing:-0.5px;
  margin:0 0 clamp(8px,0.8vw,12px);
}
.md-subtitle{
  font-size:clamp(13px,0.95vw,15.5px);
  color:rgba(255,255,255,0.6);
}
.md-grid{
  display:grid;
  grid-template-columns:minmax(0,1fr) 360px;
  gap:clamp(16px,1.6vw,24px);
  align-items:start;
}
@media (max-width:1024px){
  .md-grid{grid-template-columns:1fr;}
}
.md-col-main{display:flex;flex-direction:column;gap:clamp(16px,1.6vw,24px);min-width:0;}
.md-col-side{display:flex;flex-direction:column;gap:clamp(16px,1.6vw,24px);}
.md-panel{
  background:rgba(10,10,12,0.62);
  border:1px solid rgba(255,255,255,0.1);
  border-radius:20px;
  backdrop-filter:blur(16px);
  -webkit-backdrop-filter:blur(16px);
  box-shadow:0 18px 50px -20px rgba(0,0,0,0.7);
  overflow:hidden;
}
.md-panel-head{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:12px;
  padding:clamp(14px,1.4vw,20px) clamp(16px,1.6vw,24px);
  border-bottom:1px solid rgba(255,255,255,0.07);
}
.md-panel-toggle{width:100%;background:none;border:none;cursor:pointer;color:#fff;font-family:inherit;}
.md-panel-title{
  display:flex;
  align-items:center;
  gap:10px;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:600;
  font-size:clamp(13.5px,1vw,16px);
  color:#fff;
}
.md-panel-dot{
  width:7px;height:7px;border-radius:50%;
  background:var(--md-red);
  box-shadow:0 0 12px rgba(255,59,59,0.8);
}
.md-health{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}
.md-health-bar{width:110px;height:6px;border-radius:999px;background:rgba(255,255,255,0.1);overflow:hidden;}
.md-health-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#4ade80,#ff3b3b);transition:width .6s cubic-bezier(.22,1,.36,1);}
.md-health-num{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:13px;color:rgba(255,255,255,0.85);}
.md-health-label{font-size:12px;color:rgba(255,255,255,0.45);}
.md-summary-body{
  display:flex;
  gap:clamp(16px,1.8vw,26px);
  padding:clamp(16px,1.8vw,26px);
}
@media (max-width:640px){.md-summary-body{flex-direction:column;}}
.md-product-img{
  flex:none;
  width:clamp(110px,10vw,150px);
  height:clamp(110px,10vw,150px);
  border-radius:16px;
  background:rgba(255,255,255,0.04);
  border:1px solid rgba(255,255,255,0.1);
  display:flex;
  align-items:center;
  justify-content:center;
  overflow:hidden;
}
.md-product-img img{width:100%;height:100%;object-fit:cover;position:relative;z-index:1;}
.md-img-fallback{position:absolute;}
.md-product-img{position:relative;}
.md-icon-lg{width:44px;height:44px;color:rgba(255,255,255,0.3);}
.md-product-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:clamp(12px,1.2vw,16px);}
.md-desc{font-size:clamp(12.5px,0.9vw,14px);line-height:1.65;color:rgba(255,255,255,0.62);margin:0;}
.md-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:clamp(10px,1vw,14px);}
.md-stat{
  padding:clamp(10px,1vw,14px);
  border-radius:14px;
  background:rgba(255,255,255,0.04);
  border:1px solid rgba(255,255,255,0.08);
}
.md-stat-label{
  display:flex;
  align-items:center;
  gap:6px;
  font-size:clamp(10.5px,0.78vw,12px);
  color:rgba(255,255,255,0.5);
  margin-bottom:5px;
  text-transform:uppercase;
  letter-spacing:.05em;
}
.md-stat-val{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:600;
  font-size:clamp(14px,1.05vw,17px);
  color:#fff;
}
.md-buy{
  display:inline-flex;
  align-items:center;
  gap:8px;
  align-self:flex-start;
  background:var(--md-red);
  color:#fff;
  border:none;
  border-radius:999px;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-size:clamp(12px,0.85vw,14px);
  font-weight:600;
  letter-spacing:.3px;
  padding:clamp(9px,0.8vw,12px) clamp(16px,1.4vw,22px);
  text-decoration:none;
  cursor:pointer;
  box-shadow:0 0 22px rgba(255,59,59,0.35);
  transition:background .3s cubic-bezier(.22,1,.36,1), transform .2s, box-shadow .3s;
}
.md-buy:hover{background:#ff1a1a;box-shadow:0 0 30px rgba(255,59,59,0.5);transform:translateY(-1px);}
.md-ranges{display:flex;gap:6px;}
.md-range{
  background:none;
  border:none;
  cursor:pointer;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-size:clamp(11.5px,0.82vw,13px);
  font-weight:600;
  color:rgba(255,255,255,0.5);
  padding:6px 12px;
  border-radius:999px;
  border:1px solid transparent;
  transition:color .3s, background .3s, border-color .3s;
}
.md-range:hover{color:#fff;}
.md-range-on{color:#fff;background:rgba(255,59,59,0.14);border-color:rgba(255,59,59,0.45);}
.md-price-row{
  display:grid;
  grid-template-columns:repeat(3,1fr);
  gap:clamp(10px,1vw,14px);
  padding:clamp(16px,1.8vw,26px);
}
@media (max-width:560px){.md-price-row{grid-template-columns:1fr;}}
.md-change{
  padding:clamp(10px,1vw,14px);
  border-radius:14px;
  background:rgba(255,255,255,0.04);
  border:1px solid rgba(255,255,255,0.08);
}
.md-red{color:#ff5a5a !important;}
.md-green{color:#4ade80 !important;}
.md-last-check{
  padding:0 clamp(16px,1.8vw,26px) clamp(14px,1.5vw,20px);
  font-size:clamp(11.5px,0.82vw,13px);
  color:rgba(255,255,255,0.45);
  border-top:1px solid rgba(255,255,255,0.07);
  padding-top:clamp(12px,1.2vw,16px);
}
.md-specs{
  display:grid;
  grid-template-columns:repeat(auto-fill,minmax(220px,1fr));
  gap:clamp(10px,1vw,14px);
  padding:clamp(16px,1.8vw,26px);
}
.md-spec{
  padding:clamp(10px,1vw,14px);
  border-radius:14px;
  background:rgba(255,255,255,0.04);
  border:1px solid rgba(255,255,255,0.08);
}
.md-spec-key{
  font-size:clamp(10.5px,0.78vw,12px);
  color:rgba(255,255,255,0.5);
  text-transform:capitalize;
  margin-bottom:4px;
}
.md-spec-val{
  font-size:clamp(13px,0.95vw,15px);
  color:#fff;
  font-weight:500;
  margin:0;
}
.md-sources{display:flex;flex-direction:column;gap:clamp(12px,1.2vw,16px);padding:clamp(16px,1.8vw,26px);}
.md-trust{
  display:flex;align-items:center;gap:clamp(8px,0.9vw,14px);flex-wrap:wrap;
  margin-bottom:clamp(16px,1.6vw,24px);
}
.md-trust-item{
  display:inline-flex;align-items:center;gap:7px;
  font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;
  font-size:clamp(10.5px,0.78vw,12px);letter-spacing:.4px;
  color:rgba(255,255,255,0.62);
  background:rgba(255,255,255,0.04);
  border:1px solid rgba(255,255,255,0.1);
  border-radius:999px;padding:7px 14px;
}
.md-trust-ok{color:#7dd3a8;border-color:rgba(125,211,168,0.35);background:rgba(125,211,168,0.07);}
.md-trust-warn{color:#ffb84d;border-color:rgba(255,184,77,0.35);background:rgba(255,184,77,0.07);}
.md-trust-heal{color:#ff6b6b;border-color:rgba(255,59,59,0.4);background:rgba(255,59,59,0.08);}
.md-trust-link{
  font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;
  font-size:clamp(10.5px,0.78vw,12px);letter-spacing:.4px;
  color:#ff3b3b;text-decoration:none;margin-left:auto;
  transition:opacity .25s;
}
.md-trust-link:hover{opacity:.7;}
.md-heal-count{
  font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;letter-spacing:1px;
  color:#ff6b6b;background:rgba(255,59,59,0.08);border:1px solid rgba(255,59,59,0.3);
  border-radius:999px;padding:3px 10px;
}
.md-source{
  display:flex;
  align-items:flex-start;
  justify-content:space-between;
  gap:14px;
  flex-wrap:wrap;
  padding:clamp(14px,1.4vw,18px);
  border-radius:16px;
  background:rgba(255,255,255,0.04);
  border:1px solid rgba(255,255,255,0.08);
}
.md-btn-run{
  display:inline-flex;
  align-items:center;
  gap:7px;
  flex:none;
  background:rgba(255,255,255,0.06);
  color:#fff;
  border:1px solid rgba(255,255,255,0.14);
  border-radius:999px;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-size:clamp(11.5px,0.82vw,13px);
  font-weight:600;
  padding:clamp(8px,0.7vw,10px) clamp(14px,1.2vw,18px);
  cursor:pointer;
  transition:background .3s, border-color .3s;
}
.md-btn-run:hover{background:rgba(255,59,59,0.12);border-color:rgba(255,59,59,0.5);}
.md-btn-run:disabled{opacity:.6;cursor:default;}
.md-details{display:flex;flex-direction:column;padding:clamp(8px,0.8vw,12px) clamp(16px,1.8vw,26px) clamp(16px,1.8vw,26px);}
.md-detail{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:12px;
  padding:clamp(9px,0.9vw,12px) 0;
  border-bottom:1px solid rgba(255,255,255,0.06);
  font-size:clamp(12.5px,0.9vw,14px);
}
.md-detail:last-child{border-bottom:none;}
.md-detail span:first-child{color:rgba(255,255,255,0.5);}
.md-detail span:last-child{color:#fff;font-weight:500;}
.md-loading{
  min-height:100vh;
  background:#000;
  color:#fff;
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  gap:14px;
  font-family:var(--font-inter),'Inter',sans-serif;
}
.md-notfound{color:rgba(255,255,255,0.6);margin:0;}
.md-error{
  display:flex;
  align-items:center;
  gap:8px;
  margin:0 0 18px;
  padding:12px 16px;
  border:1px solid rgba(255,99,99,0.35);
  background:rgba(255,59,59,0.08);
  border-radius:10px;
  color:#ffb4b4;
  font-size:13.5px;
}
.md-error.md-healing{
  border-color:rgba(167,139,250,0.4);
  background:rgba(139,92,246,0.1);
  color:#d6c7ff;
}
.md-btn-ghost{
  display:inline-flex;
  align-items:center;
  gap:6px;
  background:none;
  border:1px solid rgba(255,255,255,0.2);
  color:#fff;
  border-radius:999px;
  padding:8px 18px;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-size:13px;
  cursor:pointer;
  transition:border-color .3s, background .3s;
}
.md-btn-ghost:hover{border-color:rgba(255,59,59,0.6);background:rgba(255,59,59,0.1);}
.md-icon-sm{width:15px;height:15px;}
.md-icon-xs{width:13px;height:13px;}
.md-spin{width:17px;height:17px;animation:md-rotate 0.8s linear infinite;}
@keyframes md-rotate{to{transform:rotate(360deg);}}
@media (prefers-reduced-motion: reduce){
  .md-health-fill{transition:none;}
}
`