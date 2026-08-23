'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Loader2, ArrowLeft, Search, Trash2, Zap, Clock, Shield, Activity, ExternalLink, Pause, Play, ChevronRight } from 'lucide-react'
import { formatPrice, timeAgo, cn } from '@/lib/utils'

interface MonitorItem {
  id: string
  name?: string
  is_active: boolean
  country?: string
  frequency_minutes?: number
  created_at?: string
  next_run_at?: string
  products?: {
    id: string
    name: string
    brand?: string
    model?: string
    image_url?: string
  } | null
  product_variants?: { storage?: string; color?: string } | null
  monitor_sources?: {
    id: string
    source_name?: string
    source_type?: string
    status?: string
    health_score?: number
    target_url?: string
    price_observations?: {
      price: number
      currency?: string
      availability?: string
      observed_at?: string
      product_url?: string
    }[]
  }[]
}

function getLatestObs(monitor: MonitorItem) {
  const all = (monitor.monitor_sources || []).flatMap((s) => s.price_observations || [])
  return [...all].sort((a, b) => new Date(b.observed_at || 0).getTime() - new Date(a.observed_at || 0).getTime())[0]
}

function MonitorsHistory() {
  const router = useRouter()
  const [monitors, setMonitors] = useState<MonitorItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const fetchMonitors = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/monitors')
      const text = await res.text()
      let data: unknown = null
      try { data = text ? JSON.parse(text) : null } catch { data = null }
      if (!res.ok || !Array.isArray(data)) throw new Error('Failed to load monitors')
      setMonitors(data as MonitorItem[])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load monitors')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchMonitors() }, [fetchMonitors])

  const handleToggle = async (monitor: MonitorItem) => {
    setBusy(monitor.id)
    try {
      await fetch(`/api/monitors/${monitor.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !monitor.is_active }),
      })
      setMonitors((prev) => prev.map((m) => (m.id === monitor.id ? { ...m, is_active: !m.is_active } : m)))
    } catch { /* noop */ }
    finally { setBusy(null) }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this monitor? Price history for this product will be removed.')) return
    setBusy(id)
    try {
      await fetch(`/api/monitors/${id}`, { method: 'DELETE' })
      setMonitors((prev) => prev.filter((m) => m.id !== id))
    } catch { /* noop */ }
    finally { setBusy(null) }
  }

  const activeCount = monitors.filter((m) => m.is_active).length

  return (
    <div className="ms-root">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      <div className="ms-bg" aria-hidden="true">
        <img src="/last.webp" alt="" draggable={false} />
        <div className="ms-bg-veil" />
      </div>

      <header className="ms-header">
        <Link href="/" className="ms-word">PULSE</Link>
        <div className="ms-header-right">
          <button className="ms-new" onClick={() => router.push('/monitor')}>
            <Search className="ms-icon-sm" />
            New Monitor
          </button>
          <Link href="/" className="ms-home">
            <ArrowLeft className="ms-icon-sm" />
            Back to home
          </Link>
        </div>
      </header>

      <main className="ms-main">
        <div className="ms-hero">
          <div className="ms-eyebrow">| &nbsp;LIVE MONITORS&nbsp; |</div>
          <h1 className="ms-title">
            Everything You&apos;re <span className="ms-red">Tracking</span>
          </h1>
          <p className="ms-sub">
            {activeCount > 0
              ? `${activeCount} active monitor${activeCount > 1 ? 's' : ''} watching prices every day.`
              : 'Set a product and PULSE watches the price for you.'}
          </p>
        </div>

        {error && <div className="ms-error">{error}</div>}

        {loading && (
          <div className="ms-grid">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="ms-card ms-skeleton" style={{ animationDelay: `${i * 80}ms` }}>
                <div className="ms-sk-img" />
                <div className="ms-card-body">
                  <div className="ms-sk-line w-40" />
                  <div className="ms-sk-line w-full" />
                  <div className="ms-sk-line w-24" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && monitors.length === 0 && (
          <div className="ms-empty">
            <div className="ms-empty-icon"><Activity /></div>
            <p className="ms-empty-title">No monitors yet</p>
            <p className="ms-empty-sub">Search any product and start tracking its price — PULSE checks it every day and pings you on drops.</p>
            <button className="ms-empty-btn" onClick={() => router.push('/monitor')}>
              <Search className="ms-icon-sm" />
              Search a product
            </button>
          </div>
        )}

        {!loading && monitors.length > 0 && (
          <div className="ms-grid">
            {monitors.map((monitor, i) => {
              const latest = getLatestObs(monitor)
              const sources = monitor.monitor_sources || []
              const avgHealth = sources.length
                ? Math.round(sources.reduce((a, s) => a + (s.health_score || 0), 0) / sources.length)
                : 0
              const healthyCount = sources.filter((s) => s.status === 'HEALTHY' || s.status === 'RECOVERED').length
              return (
                <div
                  key={monitor.id}
                  className="ms-card"
                  style={{ animationDelay: `${Math.min(i * 70, 500)}ms` }}
                  onClick={() => router.push(`/monitor/${monitor.id}`)}
                >
                  <div className="ms-card-top">
                    <div className="ms-card-img">
                      <Activity className="ms-icon-lg" />
                      {monitor.products?.image_url && (
                        <img
                          src={monitor.products.image_url.replace(/\\$/, '')}
                          alt={monitor.products.name}
                          loading="lazy"
                          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
                        />
                      )}
                    </div>
                    <span className={cn('ms-status', monitor.is_active ? 'ms-status-on' : 'ms-status-off')}>
                      {monitor.is_active ? <Zap className="ms-icon-xs" /> : <Clock className="ms-icon-xs" />}
                      {monitor.is_active ? 'Active' : 'Paused'}
                    </span>
                  </div>

                  <div className="ms-card-body">
                    <h3 className="ms-card-name">{monitor.products?.name || monitor.name}</h3>
                    <div className="ms-card-sub">
                      {monitor.products?.brand}
                      {monitor.products?.model && <> · {monitor.products.model}</>}
                      {monitor.product_variants && (
                        <> · {[monitor.product_variants.storage, monitor.product_variants.color].filter(Boolean).join(' / ')}</>
                      )}
                    </div>

                    <div className="ms-price-row">
                      {latest ? (
                        <>
                          <span className="ms-price">{formatPrice(Number(latest.price), latest.currency)}</span>
                          <span className={cn('ms-stock', latest.availability === 'in_stock' ? 'ms-stock-in' : 'ms-stock-out')}>
                            {latest.availability === 'in_stock' ? 'In Stock' : 'Out of Stock'}
                          </span>
                        </>
                      ) : (
                        <span className="ms-price ms-price-none">Awaiting first check</span>
                      )}
                    </div>

                    <div className="ms-sources">
                      {sources.map((s) => (
                        <span key={s.id} className="ms-source">{s.source_name || s.source_type}</span>
                      ))}
                      {sources.length === 0 && <span className="ms-source">No sources</span>}
                    </div>

                    <div className="ms-health">
                      <div className="ms-health-bar">
                        <div className="ms-health-fill" style={{ width: `${avgHealth}%` }} />
                      </div>
                      <span className="ms-health-num">{avgHealth}%</span>
                      <span className="ms-health-label">{healthyCount}/{sources.length} healthy</span>
                    </div>

                    <div className="ms-last-check">
                      <Shield className="ms-icon-xs" />
                      {latest?.observed_at ? `Last checked ${timeAgo(latest.observed_at)}` : 'No checks yet'}
                      {monitor.next_run_at && <> · next {new Date(monitor.next_run_at).toLocaleString()}</>}
                    </div>

                    <div className="ms-card-actions">
                      <span className="ms-view">
                        View details
                        <ChevronRight className="ms-icon-sm" />
                      </span>
                      <div className="ms-btn-group">
                        <button
                          className="ms-icon-btn"
                          title={monitor.is_active ? 'Pause' : 'Resume'}
                          aria-label={monitor.is_active ? 'Pause monitor' : 'Resume monitor'}
                          onClick={(e) => { e.stopPropagation(); handleToggle(monitor) }}
                          disabled={busy === monitor.id}
                        >
                          {busy === monitor.id ? <Loader2 className="ms-spin" /> : monitor.is_active ? <Pause className="ms-icon-sm" /> : <Play className="ms-icon-sm" />}
                        </button>
                        <button
                          className="ms-icon-btn ms-icon-btn-danger"
                          title="Delete"
                          aria-label="Delete monitor"
                          onClick={(e) => { e.stopPropagation(); handleDelete(monitor.id) }}
                          disabled={busy === monitor.id}
                        >
                          <Trash2 className="ms-icon-sm" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {!loading && monitors.length > 0 && (
          <div className="ms-footer-note">
            <ExternalLink className="ms-icon-xs" />
            Tip: click any card to open its live price dashboard — chart, calendar, alerts and instant re-checks.
          </div>
        )}
      </main>
    </div>
  )
}

export default function MonitorsHistoryPage() {
  return <MonitorsHistory />
}

const CSS = `
.ms-root{
  --ms-red:#ff3b3b;
  position:relative;
  min-height:100vh;
  background:#000;
  color:#fff;
  font-family:var(--font-inter),'Inter',sans-serif;
  overflow-x:hidden;
}
.ms-bg{
  position:fixed;
  inset:0;
  z-index:0;
  pointer-events:none;
}
.ms-bg img{
  width:100%;
  height:100%;
  object-fit:cover;
  object-position:center;
}
.ms-bg-veil{
  position:absolute;
  inset:0;
  background:
    radial-gradient(ellipse 90% 70% at 50% 30%, transparent 0%, rgba(0,0,0,0.55) 75%, #000 100%),
    linear-gradient(to bottom, rgba(0,0,0,0.78), rgba(0,0,0,0.68) 40%, rgba(0,0,0,0.92) 100%);
}
.ms-header{
  position:relative;
  z-index:20;
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:16px;
  flex-wrap:wrap;
  padding:clamp(18px,2.2vw,30px) clamp(24px,4vw,64px);
}
.ms-header-right{display:flex;align-items:center;gap:clamp(10px,1vw,16px);}
.ms-word{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:700;
  font-size:clamp(16px,1.3vw,22px);
  letter-spacing:.6px;
  color:#fff;
  text-decoration:none;
}
.ms-new{
  display:inline-flex;
  align-items:center;
  gap:7px;
  background:var(--ms-red);
  color:#fff;
  border:none;
  border-radius:999px;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-size:clamp(12px,0.85vw,14px);
  font-weight:600;
  letter-spacing:.3px;
  padding:clamp(8px,0.7vw,11px) clamp(15px,1.2vw,20px);
  cursor:pointer;
  box-shadow:0 0 22px rgba(255,59,59,0.35);
  transition:background .3s cubic-bezier(.22,1,.36,1), transform .2s, box-shadow .3s;
}
.ms-new:hover{background:#ff1a1a;box-shadow:0 0 30px rgba(255,59,59,0.5);transform:translateY(-1px);}
.ms-new:active{transform:translateY(0) scale(.96);}
.ms-home{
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
.ms-home:hover{background:rgba(255,59,59,0.12);border-color:rgba(255,59,59,0.5);color:#fff;}
.ms-main{
  position:relative;
  z-index:10;
  max-width:1240px;
  margin:0 auto;
  padding:clamp(20px,3vh,44px) clamp(20px,4vw,48px) clamp(60px,8vh,110px);
}
.ms-hero{
  text-align:center;
  margin-bottom:clamp(28px,3.5vw,48px);
}
.ms-eyebrow{
  font-size:clamp(10px,0.78vw,13px);
  letter-spacing:clamp(2.5px,0.2vw,4px);
  color:var(--ms-red);
  border-top:1px solid rgba(255,59,59,0.6);
  border-bottom:1px solid rgba(255,59,59,0.6);
  display:inline-block;
  padding:clamp(5px,0.4vw,8px) 0;
  margin-bottom:clamp(14px,1.4vw,20px);
}
.ms-title{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:700;
  font-size:clamp(30px,4.6vw,64px);
  line-height:1.08;
  letter-spacing:-0.5px;
  margin:0 0 clamp(10px,1vw,16px);
}
.ms-title .ms-red{color:var(--ms-red);}
.ms-sub{
  font-size:clamp(13px,0.95vw,15.5px);
  color:rgba(255,255,255,0.6);
  margin:0;
}
.ms-error{
  margin:0 auto clamp(18px,2vw,26px);
  max-width:640px;
  padding:clamp(12px,1.2vw,16px) clamp(16px,1.6vw,22px);
  background:rgba(255,59,59,0.1);
  border:1px solid rgba(255,59,59,0.4);
  border-radius:14px;
  color:#ff8a8a;
  font-size:clamp(12.5px,0.9vw,14px);
  text-align:center;
}
.ms-grid{
  display:grid;
  /* min() keeps a single column from exceeding narrow viewports (320px phones)
     instead of letting the 320px track clip cards off-canvas. */
  grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr));
  gap:clamp(14px,1.4vw,20px);
}
.ms-card{
  display:flex;
  flex-direction:column;
  background:rgba(10,10,12,0.62);
  border:1px solid rgba(255,255,255,0.1);
  border-radius:20px;
  overflow:hidden;
  backdrop-filter:blur(16px);
  -webkit-backdrop-filter:blur(16px);
  box-shadow:0 18px 50px -20px rgba(0,0,0,0.7);
  cursor:pointer;
  animation:ms-rise .6s cubic-bezier(.22,1,.36,1) both;
  transition:border-color .35s cubic-bezier(.22,1,.36,1), transform .35s cubic-bezier(.22,1,.36,1), box-shadow .35s cubic-bezier(.22,1,.36,1);
}
.ms-card:hover{
  border-color:rgba(255,59,59,0.45);
  transform:translateY(-4px);
  box-shadow:0 26px 60px -20px rgba(0,0,0,0.8), 0 0 40px -12px rgba(255,59,59,0.25);
}
@keyframes ms-rise{
  from{opacity:0; transform:translateY(22px);}
  to{opacity:1; transform:translateY(0);}
}
.ms-card-top{
  position:relative;
  display:flex;
  align-items:center;
  justify-content:center;
  height:190px;
  background:#0a0a0c;
}
.ms-card-img{
  position:relative;
  width:100%;
  height:100%;
  display:flex;
  align-items:center;
  justify-content:center;
  overflow:hidden;
}
.ms-card-img img{width:100%;height:100%;object-fit:contain;padding:16px;position:relative;z-index:1;}
.ms-icon-lg{width:44px;height:44px;color:rgba(255,255,255,0.3);position:absolute;}
.ms-status{
  position:absolute;
  top:12px;
  right:12px;
  display:inline-flex;
  align-items:center;
  gap:6px;
  font-size:clamp(10.5px,0.75vw,12px);
  font-weight:600;
  letter-spacing:.06em;
  text-transform:uppercase;
  padding:6px 11px;
  border-radius:999px;
  border:1px solid;
  backdrop-filter:blur(10px);
}
.ms-status-on{color:#4ade80;border-color:rgba(74,222,128,0.4);background:rgba(8,12,10,0.7);}
.ms-status-off{color:rgba(255,255,255,0.55);border-color:rgba(255,255,255,0.15);background:rgba(10,10,12,0.7);}
.ms-card-body{
  display:flex;
  flex-direction:column;
  gap:clamp(9px,0.9vw,13px);
  padding:clamp(14px,1.4vw,20px);
  flex:1;
}
.ms-card-name{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-size:clamp(14.5px,1.1vw,18px);
  font-weight:600;
  line-height:1.35;
  color:#fff;
  margin:0;
  display:-webkit-box;
  -webkit-line-clamp:2;
  -webkit-box-orient:vertical;
  overflow:hidden;
}
.ms-card-sub{
  font-size:clamp(12px,0.85vw,13.5px);
  color:rgba(255,255,255,0.5);
}
.ms-price-row{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
}
.ms-price{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:700;
  font-size:clamp(19px,1.5vw,24px);
  color:#fff;
}
.ms-price-none{font-size:clamp(13px,0.95vw,15px);color:rgba(255,255,255,0.5);font-weight:500;}
.ms-stock{
  font-size:clamp(11px,0.8vw,12.5px);
  font-weight:600;
  letter-spacing:.05em;
  text-transform:uppercase;
  padding:5px 11px;
  border-radius:999px;
  border:1px solid;
}
.ms-stock-in{color:#4ade80;border-color:rgba(74,222,128,0.35);background:rgba(74,222,128,0.07);}
.ms-stock-out{color:#ff8a8a;border-color:rgba(255,59,59,0.4);background:rgba(255,59,59,0.07);}
.ms-sources{display:flex;flex-wrap:wrap;gap:6px;}
.ms-source{
  font-size:clamp(10.5px,0.75vw,12px);
  color:rgba(255,255,255,0.72);
  background:rgba(255,255,255,0.06);
  border:1px solid rgba(255,255,255,0.12);
  border-radius:999px;
  padding:3px 10px;
}
.ms-health{display:flex;align-items:center;gap:10px;}
.ms-health-bar{flex:1;height:6px;border-radius:999px;background:rgba(255,255,255,0.1);overflow:hidden;}
.ms-health-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#4ade80,#ff3b3b);transition:width .6s cubic-bezier(.22,1,.36,1);}
.ms-health-num{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:12.5px;color:rgba(255,255,255,0.85);}
.ms-health-label{font-size:11.5px;color:rgba(255,255,255,0.45);}
.ms-last-check{
  display:flex;
  align-items:center;
  gap:6px;
  font-size:clamp(11.5px,0.82vw,13px);
  color:rgba(255,255,255,0.5);
}
.ms-card-actions{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:12px;
  margin-top:auto;
  padding-top:clamp(10px,1vw,14px);
  border-top:1px solid rgba(255,255,255,0.08);
}
.ms-view{
  display:inline-flex;
  align-items:center;
  gap:5px;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-size:clamp(12px,0.85vw,13.5px);
  font-weight:600;
  color:var(--ms-red);
}
.ms-btn-group{display:flex;gap:8px;}
.ms-icon-btn{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  width:36px;
  height:36px;
  border-radius:50%;
  background:rgba(255,255,255,0.06);
  border:1px solid rgba(255,255,255,0.14);
  color:rgba(255,255,255,0.7);
  cursor:pointer;
  transition:background .25s, border-color .25s, color .25s;
}
.ms-icon-btn:hover{background:rgba(255,255,255,0.12);color:#fff;}
.ms-icon-btn-danger:hover{background:rgba(255,59,59,0.14);border-color:rgba(255,59,59,0.5);color:#ff8a8a;}
.ms-icon-btn:disabled{opacity:.5;cursor:default;}
.ms-empty{
  text-align:center;
  padding:clamp(50px,7vh,90px) 0;
  display:flex;
  flex-direction:column;
  align-items:center;
}
.ms-empty-icon{
  width:64px;height:64px;
  border-radius:18px;
  border:1px solid rgba(255,255,255,0.1);
  background:rgba(255,255,255,0.04);
  display:flex;align-items:center;justify-content:center;
  margin-bottom:18px;
  color:rgba(255,59,59,0.7);
}
.ms-empty-icon svg{width:28px;height:28px;}
.ms-empty-title{font-family:var(--font-poppins),'Poppins',sans-serif;font-size:19px;font-weight:600;margin:0 0 8px;}
.ms-empty-sub{font-size:13.5px;color:rgba(255,255,255,0.45);max-width:420px;margin:0 0 22px;line-height:1.6;}
.ms-empty-btn{
  display:inline-flex;
  align-items:center;
  gap:8px;
  background:var(--ms-red);
  color:#fff;
  border:none;
  border-radius:999px;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-size:clamp(12.5px,0.85vw,14px);
  font-weight:600;
  letter-spacing:.3px;
  padding:clamp(10px,0.9vw,13px) clamp(20px,1.6vw,26px);
  cursor:pointer;
  box-shadow:0 0 24px rgba(255,59,59,0.35);
  transition:background .3s cubic-bezier(.22,1,.36,1), transform .2s, box-shadow .3s;
}
.ms-empty-btn:hover{background:#ff1a1a;box-shadow:0 0 32px rgba(255,59,59,0.5);transform:translateY(-1px);}
.ms-footer-note{
  display:flex;
  align-items:center;
  justify-content:center;
  gap:7px;
  margin-top:clamp(24px,3vw,40px);
  font-size:clamp(11.5px,0.82vw,13px);
  color:rgba(255,255,255,0.42);
}
.ms-skeleton{animation:ms-pulse 1.4s ease-in-out infinite;}
.ms-sk-img{height:190px;background:rgba(255,255,255,0.04);}
.ms-sk-line{height:12px;border-radius:6px;background:rgba(255,255,255,0.06);margin-bottom:10px;}
@keyframes ms-pulse{0%,100%{opacity:0.55;}50%{opacity:1;}}
.ms-icon-sm{width:15px;height:15px;}
.ms-icon-xs{width:13px;height:13px;}
.ms-spin{width:15px;height:15px;animation:ms-rotate 0.8s linear infinite;}
@keyframes ms-rotate{to{transform:rotate(360deg);}}
@media (prefers-reduced-motion: reduce){
  .ms-card{animation:none;}
  .ms-skeleton{animation:none;}
  .ms-health-fill{transition:none;}
}
`