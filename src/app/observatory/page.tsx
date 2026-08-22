'use client'

import { useCallback, useEffect, useState } from 'react'

interface HealingEvent {
  id: string
  monitor_source_id: string
  collector_id: string
  trigger_reason: string
  healing_request: string | null
  healing_response: Record<string, unknown> | null
  repair_approved: boolean | null
  verification_result: string | null
  status: string
  started_at: string
  completed_at: string | null
  created_at: string
  monitor_sources?: {
    id: string
    source_name: string
    source_type: string
    status: string
    health_score: number | null
    config: { lab?: boolean } | null
  } | null
}

interface SourceRow {
  id: string
  source_name: string
  source_type: string
  status: string
  health_score: number | null
  healing_attempts: number | null
  last_healed_at: string | null
  last_success_at: string | null
  config: { lab?: boolean } | null
  monitors?: { name?: string } | null
}

const STATUS_COLOR: Record<string, string> = {
  HEALTHY: '#7dd3a8',
  DEGRADED: '#ffb84d',
  HEALING: '#ff3b3b',
  VERIFYING: '#ffb84d',
  RECOVERED: '#7dd3a8',
  FAILED: '#ff5c5c',
  FAILED_PERMANENTLY: '#ff5c5c',
}

const CSS = `
.obs-root{min-height:100vh;background:#050607;color:#fff;font-family:var(--font-inter),'Inter',sans-serif;padding:clamp(20px,2vw,40px) clamp(24px,4vw,72px);position:relative;}
.obs-bg{position:fixed;inset:0;pointer-events:none;z-index:0;background:
  radial-gradient(1.5px 1.5px at 12% 22%, rgba(255,255,255,0.4) 50%, transparent 51%),
  radial-gradient(1px 1px at 34% 68%, rgba(255,255,255,0.3) 50%, transparent 51%),
  radial-gradient(1.5px 1.5px at 58% 14%, rgba(255,255,255,0.35) 50%, transparent 51%),
  radial-gradient(1px 1px at 76% 42%, rgba(255,255,255,0.28) 50%, transparent 51%),
  radial-gradient(1.5px 1.5px at 88% 78%, rgba(255,255,255,0.32) 50%, transparent 51%),
  radial-gradient(1px 1px at 45% 88%, rgba(255,255,255,0.26) 50%, transparent 51%),
  radial-gradient(ellipse 95% 60% at 50% -18%, rgba(46,229,107,0.13), transparent 62%),
  radial-gradient(ellipse 70% 45% at 85% 115%, rgba(46,229,107,0.07), transparent 60%),
  linear-gradient(155deg, transparent 52%, rgba(46,229,107,0.045) 72%, transparent 90%),
  #020604;}
.obs-root>*{position:relative;z-index:1;}
.obs-top{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:clamp(18px,2vw,30px);flex-wrap:wrap;}
.obs-brand{display:flex;align-items:center;gap:10px;cursor:pointer;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:18px;}
.obs-brand .mark{width:26px;height:26px;border:1.5px solid #fff;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:11px;}
.obs-brand .dna{color:rgba(255,255,255,0.5);font-weight:500;margin-left:-4px;}
.obs-links{display:flex;gap:22px;font-size:13.5px;color:rgba(255,255,255,0.65);}
.obs-links span{cursor:pointer;transition:color .25s;}
.obs-links span:hover{color:#ff3b3b;}
.obs-head{margin-bottom:clamp(20px,2.2vw,32px);}
.obs-eyebrow{display:inline-block;font-size:10.5px;letter-spacing:3.5px;color:#ff3b3b;border-top:1px solid #ff3b3b;border-bottom:1px solid #ff3b3b;padding:5px 0;margin-bottom:14px;}
.obs-title{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(32px,4vw,58px);line-height:1.02;letter-spacing:-0.02em;text-transform:uppercase;}
.obs-sub{font-size:clamp(13px,1vw,15px);color:rgba(255,255,255,0.6);max-width:70ch;line-height:1.6;margin-top:10px;}
.stat-row{display:flex;gap:clamp(12px,1.4vw,20px);flex-wrap:wrap;margin-bottom:clamp(22px,2.4vw,34px);}
.stat{background:#0b0d0e;border:1px solid rgba(255,255,255,0.09);border-radius:16px;padding:clamp(14px,1.4vw,22px) clamp(18px,2vw,30px);min-width:150px;}
.stat .n{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(28px,3vw,44px);}
.stat .l{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;letter-spacing:1.5px;color:rgba(255,255,255,0.45);text-transform:uppercase;margin-top:4px;}
.section-label{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11px;letter-spacing:2px;color:rgba(255,255,255,0.5);text-transform:uppercase;margin-bottom:14px;display:flex;align-items:center;gap:10px;}
.section-label::after{content:"";flex:1;height:1px;background:rgba(255,255,255,0.08);}
.src-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;margin-bottom:clamp(28px,3vw,44px);}
.src-card{background:#0b0d0e;border:1px solid rgba(255,255,255,0.09);border-radius:14px;padding:14px 16px;}
.src-card.lab{border-color:rgba(255,59,59,0.35);background:linear-gradient(180deg,rgba(255,59,59,0.06),#0b0d0e);}
.src-name{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:12px;color:#e8eae6;margin-bottom:9px;word-break:break-word;}
.src-status{display:inline-flex;align-items:center;gap:7px;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;font-weight:700;letter-spacing:1px;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,0.04);}
.src-status::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor;}
.src-meta{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;color:rgba(255,255,255,0.4);margin-top:9px;line-height:1.6;}
.ev-list{display:flex;flex-direction:column;gap:10px;}
.ev-card{background:#0b0d0e;border:1px solid rgba(255,255,255,0.09);border-radius:14px;padding:14px 18px;display:flex;gap:16px;align-items:flex-start;}
.ev-when{flex:none;width:150px;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;color:rgba(255,255,255,0.4);line-height:1.7;padding-top:2px;}
.ev-body{flex:1;min-width:0;}
.ev-src{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;letter-spacing:1px;text-transform:uppercase;margin-bottom:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;}
.badge{font-size:9.5px;font-weight:700;letter-spacing:1px;padding:2px 8px;border-radius:999px;border:1px solid currentColor;}
.ev-reason{font-size:13px;line-height:1.55;color:rgba(235,238,232,0.85);word-break:break-word;}
.ev-evidence{margin-top:9px;border-left:2px solid rgba(255,255,255,0.1);padding-left:10px;display:flex;flex-direction:column;gap:5px;}
.ev-ev-row{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;line-height:1.6;color:rgba(235,238,232,0.6);word-break:break-word;}
.ev-ev-row span{display:inline-block;margin-right:10px;font-size:9px;font-weight:700;letter-spacing:1.2px;color:rgba(255,59,59,0.75);}
.ev-foot{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;color:rgba(255,255,255,0.42);margin-top:7px;display:flex;gap:14px;flex-wrap:wrap;}
.empty-block{color:rgba(255,255,255,0.35);font-size:13.5px;line-height:1.8;padding:26px 4px;background:#0b0d0e;border:1px dashed rgba(255,255,255,0.12);border-radius:14px;text-align:center;}
.refresh-hint{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;color:rgba(255,255,255,0.4);}
`

function fmt(ts: string | null): string {
  if (!ts) return '—'
  const d = new Date(ts)
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

// Compact one-line summary of whatever Bright Data returned for the heal call.
function responseSummary(res: Record<string, unknown> | null): string | null {
  if (!res) return null
  if (typeof res.error === 'string') {
    // Strip per-attempt polling noise so the reply reads as a verdict
    const cleaned = res.error.replace(/Step: \S* — polling \(attempt \d+\/600\)/g, '').replace(/\n{2,}/g, '\n')
    return `error: ${cleaned.slice(-260)}`
  }
  const parts: string[] = []
  for (const key of ['status', 'state', 'message', 'job_id', 'collector_id']) {
    const v = res[key]
    if (typeof v === 'string' && v.trim()) parts.push(`${key}: ${v.trim().slice(0, 80)}`)
    else if (typeof v === 'number') parts.push(`${key}: ${v}`)
  }
  return parts.length ? parts.join(' · ') : null
}

export default function ObservatoryPage() {
  const [events, setEvents] = useState<HealingEvent[]>([])
  const [sources, setSources] = useState<SourceRow[]>([])
  const [stats, setStats] = useState({ totalHeals: 0, recovered: 0, failed: 0, verifiedObservations: 0, unverifiedPublished: 0 })
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/healing?limit=80', { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json()
      setEvents(data.events ?? [])
      setSources(data.sources ?? [])
      setStats(data.stats ?? { totalHeals: 0, recovered: 0, failed: 0, verifiedObservations: 0, unverifiedPublished: 0 })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 5000)
    return () => clearInterval(t)
  }, [load])

  return (
    <div className="obs-root">
      <div className="obs-bg" />
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="obs-top">
        <div className="obs-brand" onClick={() => (window.location.href = '/')}>
          <span className="mark">::</span>
          <span>PUL<span className="dna">SE</span></span>
        </div>
        <div className="obs-links">
          <span onClick={() => (window.location.href = '/monitor')}>Search</span>
          <span onClick={() => (window.location.href = '/lab')}>Resilience Lab</span>
          <span onClick={() => (window.location.href = '/monitors')}>History</span>
        </div>
      </div>

      <div className="obs-head">
        <div className="obs-eyebrow">| &nbsp;HEALING OBSERVATORY&nbsp; |</div>
        <h1 className="obs-title">Every Break.<br />Every Recovery.</h1>
        <p className="obs-sub">
          The complete audit trail of PULSE&apos;s self-healing pipeline — real events from the production database.
          When validation fails, Bright Data repairs the collector, re-runs the page and re-validates. Every step is recorded here automatically.
          <span className="refresh-hint"> · auto-refresh 5s</span>
        </p>
      </div>

      <div className="stat-row">
        <div className="stat"><div className="n" style={{ color: '#2ee56b' }}>{stats.verifiedObservations}</div><div className="l">Verified Prices Published</div></div>
        <div className="stat"><div className="n">{stats.unverifiedPublished}</div><div className="l">Unverified Numbers Ever Shown</div></div>
        <div className="stat"><div className="n">{stats.totalHeals}</div><div className="l">Healing Events</div></div>
        <div className="stat"><div className="n" style={{ color: '#7dd3a8' }}>{stats.recovered}</div><div className="l">Recovered ✓</div></div>
        <div className="stat"><div className="n" style={{ color: stats.failed ? '#ff5c5c' : undefined }}>{stats.failed}</div><div className="l">Failed</div></div>
        <div className="stat"><div className="n">{sources.length}</div><div className="l">Monitored Sources</div></div>
      </div>

      <div className="section-label">Source Health — live state machine</div>
      <div className="src-grid">
        {!loading && sources.length === 0 && (
          <div className="empty-block" style={{ gridColumn: '1/-1' }}>
            No monitored sources yet. Create a monitor from search and its sources appear here with live status.
          </div>
        )}
        {sources.map((s) => (
          <div key={s.id} className={`src-card${s.config?.lab || s.source_name.startsWith('Resilience Lab') ? ' lab' : ''}`}>
            <div className="src-name">{s.config?.lab || s.source_name.startsWith('Resilience Lab') ? '🧪 ' : ''}{s.source_name}</div>
            <span className="src-status" style={{ color: STATUS_COLOR[s.status] ?? '#aaa' }}>{s.status}</span>
            <div className="src-meta">
              HEALTH {s.health_score ?? 0}/100 · ATTEMPTS {s.healing_attempts ?? 0}<br />
              LAST HEAL {fmt(s.last_healed_at)} · LAST OK {fmt(s.last_success_at)}
            </div>
          </div>
        ))}
      </div>

      <div className="section-label">Healing Event Timeline</div>
      {!loading && events.length === 0 && (
        <div className="empty-block">
          No healing events yet — which means nothing has broken (yet).<br />
          Head to the <span style={{ color: '#ff3b3b', cursor: 'pointer' }} onClick={() => (window.location.href = '/lab')}>Resilience Lab</span> to break a scraper on purpose and watch this timeline fill up in real time.
        </div>
      )}
      <div className="ev-list">
        {events.map((ev) => {
          const src = ev.monitor_sources
          const isLab = src?.config?.lab === true || (src?.source_name ?? '').startsWith('Resilience Lab')
          const verified = ev.verification_result === 'VERIFIED'
          return (
            <div key={ev.id} className="ev-card">
              <div className="ev-when">
                {new Date(ev.created_at).toLocaleDateString()}<br />
                {new Date(ev.created_at).toLocaleTimeString()}
              </div>
              <div className="ev-body">
                <div className="ev-src" style={{ color: verified ? '#7dd3a8' : ev.status === 'failed' ? '#ff5c5c' : '#ffb84d' }}>
                  {isLab && <span className="badge" style={{ color: '#ff3b3b' }}>🧪 LAB</span>}
                  <span>{src?.source_name ?? ev.monitor_source_id}</span>
                  <span className="badge" style={{ color: STATUS_COLOR[src?.status ?? ''] ?? '#aaa' }}>{src?.status ?? '?'}</span>
                </div>
                <div className="ev-reason">{ev.trigger_reason}</div>
                {(ev.healing_request || responseSummary(ev.healing_response)) && (
                  <div className="ev-evidence">
                    {ev.healing_request && (
                      <div className="ev-ev-row"><span>SENT TO BRIGHT DATA</span>{ev.healing_request.slice(0, 220)}</div>
                    )}
                    {(() => {
                      const summary = responseSummary(ev.healing_response)
                      return summary ? <div className="ev-ev-row"><span>BRIGHT DATA REPLY</span>{summary}</div> : null
                    })()}
                  </div>
                )}
                <div className="ev-foot">
                  <span>COLLECTOR {ev.collector_id.slice(0, 14)}…</span>
                  <span>REPAIR {ev.repair_approved ? 'APPROVED ✓' : 'PENDING'}</span>
                  <span>VERIFICATION {ev.verification_result ?? '—'}</span>
                  <span>DURATION {ev.completed_at ? `${((Date.parse(ev.completed_at) - Date.parse(ev.started_at)) / 1000).toFixed(1)}s` : 'running…'}</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
