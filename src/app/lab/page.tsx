'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { LabSession } from '@/lib/lab/store'

const ACTIVE_STATUSES = new Set(['CAPTURING_BASELINE', 'RUNNING', 'HEALING'])

type MutationType = 'REMOVE_FIELD' | 'RENAME_FIELD' | 'CHANGE_VALUE'

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  CAPTURING_BASELINE: { label: 'CAPTURING BASELINE', color: '#ffb84d', bg: 'rgba(255,184,77,0.12)' },
  READY: { label: 'ARMED · BASELINE VERIFIED', color: '#7dd3a8', bg: 'rgba(125,211,168,0.1)' },
  RUNNING: { label: 'TEST RUNNING', color: '#ffb84d', bg: 'rgba(255,184,77,0.12)' },
  HEALING: { label: 'HEALING REQUIRED → BRIGHT DATA REPAIRING', color: '#ffb84d', bg: 'rgba(255,184,77,0.14)' },
  HEALTHY_PASS: { label: 'VALIDATION PASSED · LEGITIMATE CHANGE', color: '#7dd3a8', bg: 'rgba(125,211,168,0.1)' },
  ANOMALY_DETECTED: { label: 'ANOMALY FLAGGED · DEGRADED', color: '#ffb84d', bg: 'rgba(255,184,77,0.14)' },
  RECOVERED: { label: 'RECOVERED · SOURCE RESTORED', color: '#2ee56b', bg: 'rgba(46,229,107,0.12)' },
  HEAL_FAILED: { label: 'HEALING FAILED', color: '#ff3b3b', bg: 'rgba(255,59,59,0.16)' },
  SESSION_FAILED: { label: 'SESSION FAILED', color: '#ff3b3b', bg: 'rgba(255,59,59,0.16)' },
}

const LEVEL_COLOR: Record<string, string> = {
  info: 'rgba(255,255,255,0.55)',
  success: '#7dd3a8',
  warn: '#ffb84d',
  error: '#ff5c5c',
  heal: '#2ee56b',
}

const CSS = `
.lab-root{min-height:100vh;background:#050607;color:#fff;font-family:var(--font-inter),'Inter',sans-serif;padding:clamp(20px,2vw,40px) clamp(24px,4vw,72px);position:relative;}
.lab-bg{position:fixed;inset:0;background:url('/last.jpeg') center/cover no-repeat;opacity:.10;pointer-events:none;z-index:0;}
.lab-root>*{position:relative;z-index:1;}
.lab-top{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:clamp(18px,2vw,30px);flex-wrap:wrap;}
.lab-brand{display:flex;align-items:center;gap:10px;cursor:pointer;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:18px;}
.lab-brand .mark{width:26px;height:26px;border:1.5px solid #fff;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:11px;}
.lab-brand .dna{color:rgba(255,255,255,0.5);font-weight:500;margin-left:-4px;}
.lab-links{display:flex;gap:22px;font-size:13.5px;color:rgba(255,255,255,0.65);}
.lab-links span{cursor:pointer;transition:color .25s;}
.lab-links span:hover{color:#ff3b3b;}
.boundary-chip{display:inline-flex;align-items:center;gap:8px;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;letter-spacing:1px;color:#7dd3a8;border:1px solid rgba(125,211,168,0.35);background:rgba(125,211,168,0.07);border-radius:999px;padding:6px 14px;}
.boundary-chip .lock{font-size:11px;}
.lab-head{margin-bottom:clamp(22px,2.4vw,36px);}
.lab-eyebrow{display:inline-block;font-size:10.5px;letter-spacing:3.5px;color:#ff3b3b;border-top:1px solid #ff3b3b;border-bottom:1px solid #ff3b3b;padding:5px 0;margin-bottom:14px;}
.lab-title{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(34px,4.2vw,64px);line-height:1.02;letter-spacing:-0.02em;text-transform:uppercase;}
.lab-sub{font-size:clamp(13px,1vw,15.5px);color:rgba(255,255,255,0.6);max-width:72ch;line-height:1.6;margin-top:10px;}
.lab-sub b{color:#fff;font-weight:600;}
.lab-controls{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:clamp(18px,2vw,28px);}
.seg{display:flex;border:1px solid rgba(255,255,255,0.14);border-radius:999px;overflow:hidden;background:rgba(5,6,7,0.6);}
.seg button{background:transparent;border:none;color:rgba(255,255,255,0.6);font-family:inherit;font-size:13px;font-weight:600;padding:9px 20px;cursor:pointer;transition:all .25s;}
.seg button.on{background:#ff3b3b;color:#fff;}
.lab-start{background:#fff;color:#0a0a0a;border:none;border-radius:999px;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:600;font-size:13.5px;padding:10px 24px;cursor:pointer;display:inline-flex;align-items:center;gap:8px;transition:all .3s;}
.lab-start:hover:not(:disabled){background:#ff3b3b;color:#fff;box-shadow:0 0 24px rgba(255,59,59,0.45);}
.lab-start:disabled{opacity:.35;cursor:not-allowed;}
.lab-note{font-size:12px;color:rgba(255,255,255,0.45);max-width:52ch;line-height:1.5;}

/* MONITOR CARD */
.monitor-card{display:grid;grid-template-columns:minmax(220px,1.4fr) auto auto auto;gap:clamp(18px,2.4vw,44px);align-items:center;background:rgba(11,13,14,0.82);border:1px solid rgba(255,255,255,0.1);border-radius:18px;padding:clamp(18px,1.8vw,28px) clamp(20px,2.2vw,36px);margin-bottom:clamp(18px,2vw,28px);backdrop-filter:blur(10px);}
.mc-name{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:600;font-size:clamp(15px,1.25vw,19px);line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
.mc-price{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(30px,3vw,48px);letter-spacing:-1px;white-space:nowrap;}
.mc-price small{font-size:.38em;font-weight:400;color:rgba(255,255,255,0.55);letter-spacing:0;}
.mc-status{display:inline-flex;align-items:center;gap:8px;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:12px;font-weight:700;letter-spacing:1.5px;}
.mc-status .dot{width:9px;height:9px;border-radius:50%;background:currentColor;box-shadow:0 0 12px currentColor;}
.mc-status.pulse .dot{animation:pulse-dot 1.4s ease-in-out infinite;}
@keyframes pulse-dot{0%,100%{opacity:1;}50%{opacity:.25;}}
.mc-meta{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11px;color:rgba(255,255,255,0.5);line-height:1.9;text-align:right;}
@media (max-width:1000px){.monitor-card{grid-template-columns:1fr 1fr;}}

.lab-grid{display:grid;grid-template-columns:minmax(320px,1.1fr) minmax(300px,1fr) minmax(340px,1.15fr);gap:clamp(14px,1.4vw,22px);align-items:start;}
@media (max-width:1100px){.lab-grid{grid-template-columns:1fr;}}
.panel{background:rgba(11,13,14,0.85);border:1px solid rgba(255,255,255,0.09);border-radius:16px;padding:clamp(16px,1.4vw,24px);min-height:420px;display:flex;flex-direction:column;backdrop-filter:blur(10px);}
.panel-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;}
.panel-tag{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;font-weight:700;letter-spacing:1.5px;color:rgba(255,255,255,0.45);}
.locked-tag{display:inline-flex;align-items:center;gap:6px;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:9.5px;font-weight:700;letter-spacing:1.5px;color:#7dd3a8;border:1px solid rgba(125,211,168,0.35);border-radius:6px;padding:3px 8px;}
.panel-live{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;letter-spacing:1px;color:#7dd3a8;display:flex;align-items:center;gap:6px;}
.panel-live::before{content:"";width:7px;height:7px;border-radius:50%;background:#7dd3a8;animation:pulse-dot 1.6s ease-in-out infinite;}
.code-block{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11.5px;line-height:1.9;background:#07090a;border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:14px 16px;color:rgba(235,238,232,0.82);white-space:pre-wrap;word-break:break-word;}
.code-block .c-key{color:#ff8f8f;}
.code-block .c-str{color:#a8d5b8;}
.code-block .c-dim{color:rgba(255,255,255,0.38);}
.kv{display:flex;flex-direction:column;gap:11px;}
.kv-row{border-left:2px solid rgba(255,59,59,0.55);padding:2px 0 2px 12px;}
.kv-k{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;letter-spacing:1.2px;color:rgba(255,255,255,0.4);text-transform:uppercase;margin-bottom:3px;}
.kv-v{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:12.5px;color:#e8eae6;word-break:break-all;line-height:1.5;}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;}
.chip{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;color:#cfd3cc;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);border-radius:6px;padding:3px 8px;}
.healed-card{margin-top:auto;border:1px solid rgba(46,229,107,0.45);background:rgba(46,229,107,0.08);border-radius:12px;padding:16px 18px;animation:ev-in .5s ease;}
.healed-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;}
.healed-title{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:14px;letter-spacing:1px;color:#2ee56b;display:flex;align-items:center;gap:8px;}
.status-banner{border-radius:12px;padding:14px 18px;margin-bottom:16px;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:14px;letter-spacing:.5px;text-transform:uppercase;display:flex;align-items:center;gap:10px;}
.editor-form{display:flex;flex-direction:column;gap:13px;}
.field-label{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;letter-spacing:1.5px;color:rgba(255,255,255,0.45);text-transform:uppercase;margin-bottom:6px;}
.presets{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
.preset{background:#0e1512;border:1px solid rgba(125,211,168,0.3);border-radius:9px;color:#a9dcc0;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;padding:10px 8px;cursor:pointer;transition:all .25s;text-align:left;line-height:1.5;}
.preset:hover:not(:disabled){background:rgba(125,211,168,0.12);}
.preset.danger{background:#160d0d;border-color:rgba(255,59,59,0.35);color:#ffb3b3;}
.preset.danger:hover:not(:disabled){background:rgba(255,59,59,0.12);}
.preset small{display:block;color:rgba(255,255,255,0.42);font-size:9.5px;margin-top:3px;}
.select,input[type="number"],input[type="text"]{width:100%;background:#101315;border:1px solid rgba(255,255,255,0.14);border-radius:9px;color:#fff;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:13px;padding:10px 12px;outline:none;transition:border-color .25s;}
.select:focus,input:focus{border-color:rgba(255,59,59,0.6);}
.run-btn{background:#ff3b3b;color:#fff;border:none;border-radius:999px;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:14px;letter-spacing:.5px;padding:13px 20px;cursor:pointer;transition:all .3s;text-transform:uppercase;}
.run-btn:hover:not(:disabled){box-shadow:0 0 30px rgba(255,59,59,0.5);transform:translateY(-1px);}
.run-btn:disabled{opacity:.35;cursor:not-allowed;transform:none;box-shadow:none;}
.mut-types{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;}
.mut-type{background:#101315;border:1px solid rgba(255,255,255,0.12);border-radius:9px;color:rgba(255,255,255,0.6);font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11px;padding:10px 6px;cursor:pointer;transition:all .25s;text-align:center;}
.mut-type.on{border-color:#ff3b3b;color:#fff;background:rgba(255,59,59,0.12);}
.trace{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:9px;max-height:560px;padding-right:6px;}
.ev{display:flex;gap:10px;font-size:12.5px;line-height:1.5;animation:ev-in .3s ease;}
@keyframes ev-in{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:none;}}
.ev-ts{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;color:rgba(255,255,255,0.32);white-space:nowrap;padding-top:2px;}
.ev-phase{flex:none;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:9.5px;font-weight:700;letter-spacing:1px;border:1px solid currentColor;border-radius:5px;padding:2px 6px;height:fit-content;margin-top:1px;}
.ev-msg{color:rgba(235,238,232,0.85);word-break:break-word;}
.empty{color:rgba(255,255,255,0.35);font-size:13px;line-height:1.7;padding:30px 8px;text-align:center;}
.err-line{color:#ff6b6b;font-size:13px;background:rgba(255,59,59,0.08);border:1px solid rgba(255,59,59,0.3);border-radius:9px;padding:10px 14px;margin-top:12px;}
`

export default function LabPage() {
  const [sourceType, setSourceType] = useState<'AMAZON' | 'FLIPKART' | 'WEB'>('AMAZON')
  const [session, setSession] = useState<LabSession | null>(null)
  const [starting, setStarting] = useState(false)
  const [runningTest, setRunningTest] = useState(false)
  const [mutType, setMutType] = useState<MutationType>('REMOVE_FIELD')
  const [field, setField] = useState('price')
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const traceRef = useRef<HTMLDivElement>(null)

  const poll = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/lab/session?id=${id}`, { cache: 'no-store' })
      if (!res.ok) return
      const data: LabSession = await res.json()
      setSession(data)
    } catch {}
  }, [])

  useEffect(() => {
    if (!session || !ACTIVE_STATUSES.has(session.status)) return
    const t = setInterval(() => poll(session.id), 1500)
    return () => clearInterval(t)
  }, [session?.id, session?.status, poll])

  useEffect(() => {
    if (traceRef.current) traceRef.current.scrollTop = traceRef.current.scrollHeight
  }, [session?.events.length])

  const startSession = async () => {
    setStarting(true)
    setError(null)
    setSession(null)
    try {
      const res = await fetch('/api/lab/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceType }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to start session')
      setSession(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setStarting(false)
    }
  }

  const runTest = async (mutation?: { type: MutationType; field: string; value?: number }) => {
    if (!session) return
    setRunningTest(true)
    setError(null)
    try {
      const res = await fetch('/api/lab/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: session.id, mutation: mutation ?? { type: mutType, field, value: value ? Number(value) : undefined } }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Run failed')
      setSession(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setRunningTest(false)
    }
  }

  const baseline = session?.baseline
  const rawFields = baseline?.raw ? Object.keys(baseline.raw).filter((k) => !['product_url', 'product_page_url', 'input'].includes(k)) : []
  const busy = starting || runningTest || (!!session && ACTIVE_STATUSES.has(session.status))
  const statusMeta = session ? STATUS_META[session.status] : null

  const monitorStatus = (() => {
    if (!session || !baseline) return null
    switch (session.status) {
      case 'READY': case 'RUNNING': return { label: '● HEALTHY', cls: '', color: '#7dd3a8' }
      case 'CAPTURING_BASELINE': return { label: '● VERIFYING…', cls: 'pulse', color: '#ffb84d' }
      case 'HEALTHY_PASS': return { label: '● VERIFIED', cls: '', color: '#7dd3a8' }
      case 'ANOMALY_DETECTED': return { label: '● DEGRADED', cls: 'pulse', color: '#ffb84d' }
      case 'HEALING': return { label: '● HEALING', cls: 'pulse', color: '#ffb84d' }
      case 'RECOVERED': return { label: '● RECOVERED', cls: '', color: '#2ee56b' }
      default: return { label: '● FAILED', cls: '', color: '#ff3b3b' }
    }
  })()

  const legitDropValue = baseline ? Math.round((baseline.normalized.price * 0.94) / 10) * 10 : 0

  return (
    <div className="lab-root">
      <div className="lab-bg" />
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="lab-top">
        <div className="lab-brand" onClick={() => (window.location.href = '/')}>
          <span className="mark">::</span>
          <span>PUL<span className="dna">SE</span></span>
        </div>
        <div className="lab-links">
          <span onClick={() => (window.location.href = '/how-it-works')}>How It Works</span>
          <span onClick={() => (window.location.href = '/monitor')}>Search</span>
          <span onClick={() => (window.location.href = '/observatory')}>Healing Observatory</span>
          <span onClick={() => (window.location.href = '/monitors')}>History</span>
        </div>
        <div className="boundary-chip"><span className="lock">🔒</span> TEST ENVIRONMENT — Production collector locked. Mutations affect this test run only.</div>
      </div>

      <div className="lab-head">
        <div className="lab-eyebrow">| &nbsp;RESILIENCE LAB&nbsp; |</div>
        <h1 className="lab-title">Break It.<br />Watch It Heal.</h1>
        <p className="lab-sub">
          PULSE captures a real baseline with the <b>live production collector</b>, you mutate the extraction output like a
          real site change would, and the result flows through the <b>exact same validation and healing pipeline as production</b>.
          Healing runs on an isolated lab clone — production is never modified.
        </p>
      </div>

      <div className="lab-controls">
        <div className="seg">
          {(['AMAZON', 'FLIPKART', 'WEB'] as const).map((t) => (
            <button key={t} className={sourceType === t ? 'on' : ''} onClick={() => setSourceType(t)}>
              {t}
            </button>
          ))}
        </div>
        <button className="lab-start" onClick={startSession} disabled={busy}>
          {starting ? 'Starting…' : session ? 'Restart Session ↻' : 'Start Session →'}
        </button>
        <div className="lab-note">
          Baseline uses the REAL collector against the live site. Refreshing this page resets the test session only —
          monitors and history are untouched.
        </div>
      </div>

      {error && <div className="err-line">⚠ {error}</div>}

      {/* MONITOR CARD */}
      {baseline && monitorStatus && (
        <div className="monitor-card">
          <div className="mc-name">{baseline.normalized.productName}</div>
          <div className="mc-price">
            ₹{(session?.status === 'RECOVERED' && session.healedPrice ? session.healedPrice : baseline.normalized.price)?.toLocaleString?.()}
            <small> {baseline.normalized.currency}</small>
          </div>
          <div className={`mc-status ${monitorStatus.cls}`} style={{ color: monitorStatus.color }}>{monitorStatus.label}</div>
          <div className="mc-meta">
            last verified {new Date(session!.status === 'RECOVERED' ? (session!.events[session!.events.length - 1]?.ts ?? baseline.capturedAt) : baseline.capturedAt).toLocaleTimeString()}<br />
            collector {session!.productionCollectorId.slice(0, 14)}…<br />
            lab clone {session!.labCollectorId ? `${session!.labCollectorId.slice(0, 14)}…` : 'provisioning…'}
          </div>
        </div>
      )}

      <div className="lab-grid">
        {/* LEFT: PRODUCTION COLLECTOR (LOCKED) + HEALED COLLECTOR AFTER RECOVERY */}
        <div className="panel">
          <div className="panel-head">
            <span className="panel-tag">PRODUCTION COLLECTOR</span>
            <span className="locked-tag">🔒 LOCKED · READ-ONLY</span>
          </div>
          {!session?.contract ? (
            <div className="empty">
              Start a session to load the real collector configuration:<br />IDs, extraction contract, adapter mapping and validation schema — read from runtime, not mocked.
            </div>
          ) : (
            <>
              <div className="code-block">
                <span className="c-dim">{'//'} live configuration · source of truth: Bright Data Scraper Studio{'\n'}</span>
                <span className="c-key">collector</span>   {session.productionCollectorId}{'\n'}
                <span className="c-key">target</span>      <span className="c-str">&ldquo;{session.contract.targetUrl.slice(0, 72)}…&rdquo;</span>{'\n'}
                <span className="c-key">extract</span>     product_name, price(INR), currency,{'\n'}
                {'           '}availability_status, image_url, product_url{'\n'}
                <span className="c-key">validate</span>    <span className="c-dim">{session.contract.zodFields.length}-field zod schema</span>{'\n'}
                <span className="c-key">anomaly</span>     <span className="c-dim">{session.contract.anomalyRule}</span>{'\n'}
                <span className="c-key">write</span>       price_observations · scrape_runs · healing_events
              </div>

              {session.contract.zodFields.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <div className="field-label">Validation contract ({session.contract.adapterSourceName})</div>
                  <div className="chips">
                    {session.contract.zodFields.map((f) => (
                      <span key={f} className="chip">{f}</span>
                    ))}
                  </div>
                </div>
              )}

              {session.status === 'RECOVERED' && session.labCollectorId && (
                <div className="healed-card">
                  <div className="healed-head">
                    <span className="healed-title"><span className="dot" style={{ width: 9, height: 9, borderRadius: '50%', background: '#2ee56b', boxShadow: '0 0 12px #2ee56b', display: 'inline-block' }} /> HEALED COLLECTOR</span>
                    <span className="locked-tag" style={{ color: '#2ee56b', borderColor: 'rgba(46,229,107,0.4)' }}>● RECOVERED</span>
                  </div>
                  <div className="kv-v" style={{ lineHeight: 1.9 }}>
                    <span className="c-dim" style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11 }}>clone&nbsp;&nbsp;</span>{session.labCollectorId}<br />
                    <span className="c-dim" style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11 }}>price&nbsp;&nbsp;</span>₹{session.healedPrice?.toLocaleString?.()} re-verified on live page<br />
                    <span className="c-dim" style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11 }}>repair&nbsp;</span>Bright Data healing workflow — extraction path regenerated by AI, re-run and re-validated against the same schema
                  </div>
                  <div className="lab-note" style={{ marginTop: 10 }}>
                    Full break → heal → recover timeline is persisted in healing_events and visible in the Observatory.
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* CENTER: TEST MUTATION EDITOR */}
        <div className="panel">
          <div className="panel-head">
            <span className="panel-tag">TEST MUTATION</span>
          </div>

          {statusMeta && (
            <div className="status-banner" style={{ color: statusMeta.color, background: statusMeta.bg }}>
              {ACTIVE_STATUSES.has(session!.status) && <span className="panel-live" />}
              {statusMeta.label}
            </div>
          )}

          {!session || !session.baseline ? (
            <div className="empty">
              {session && session.status === 'CAPTURING_BASELINE'
                ? 'Capturing baseline from the live production collector…'
                : 'No active baseline. Start a session above.'}
            </div>
          ) : (
            <div className="editor-form">
              <div>
                <div className="field-label">Scenario presets</div>
                <div className="presets">
                  <button
                    className="preset"
                    disabled={busy}
                    onClick={() => runTest({ type: 'CHANGE_VALUE', field: 'price', value: legitDropValue })}
                  >
                    LEGIT PRICE DROP<small>₹{legitDropValue.toLocaleString()} vs ₹{baseline!.normalized.price.toLocaleString()} → should pass as VERIFIED</small>
                  </button>
                  <button
                    className="preset danger"
                    disabled={busy}
                    onClick={() => runTest({ type: 'REMOVE_FIELD', field: 'price' })}
                  >
                    BREAK EXTRACTION<small>delete price field → VALIDATION FAILED → HEALING REQUIRED</small>
                  </button>
                </div>
              </div>

              <div style={{ borderTop: '1px dashed rgba(255,255,255,0.1)', paddingTop: 12 }}>
                <div className="field-label">Custom mutation</div>
                <div className="mut-types">
                  {(['REMOVE_FIELD', 'RENAME_FIELD', 'CHANGE_VALUE'] as MutationType[]).map((t) => (
                    <button key={t} className={`mut-type${mutType === t ? ' on' : ''}`} onClick={() => setMutType(t)}>
                      {t === 'REMOVE_FIELD' ? 'KILL FIELD' : t === 'RENAME_FIELD' ? 'RENAME FIELD' : 'CHANGE VALUE'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="field-label">Field in collector output</div>
                <select className="select" value={field} onChange={(e) => setField(e.target.value)}>
                  {rawFields.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>
              {mutType === 'CHANGE_VALUE' && (
                <div>
                  <div className="field-label">New price value</div>
                  <input type="number" inputMode="decimal" placeholder="e.g. 1099" value={value} onChange={(e) => setValue(e.target.value)} />
                </div>
              )}
              <button className="run-btn" onClick={() => runTest()} disabled={busy}>
                {runningTest ? 'Running…' : session.status === 'HEALING' ? 'Bright Data healing in progress…' : 'RUN RESILIENCE TEST ▸'}
              </button>
            </div>
          )}
        </div>

        {/* RIGHT: LIVE EXECUTION TRACE */}
        <div className="panel">
          <div className="panel-head">
            <span className="panel-tag">EXECUTION TRACE</span>
            {!!session && <span className="panel-live">{session.events.length} EVENTS</span>}
          </div>
          {!session || session.events.length === 0 ? (
            <div className="empty">
              Every step of the pipeline appears here in real time:<br />
              baseline capture → mutation → normalization → schema + anomaly validation → Bright Data healing → re-run → re-validate → recovery.
            </div>
          ) : (
            <div className="trace" ref={traceRef}>
              {session.events.map((ev, i) => (
                <div key={i} className="ev">
                  <span className="ev-ts">{new Date(ev.ts).toLocaleTimeString()}</span>
                  <span className="ev-phase" style={{ color: LEVEL_COLOR[ev.level] }}>{ev.phase}</span>
                  <span className="ev-msg" style={{ color: ev.level === 'error' ? '#ff8585' : undefined }}>{ev.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
