'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { LabSession } from '@/lib/lab/store'

const ACTIVE_STATUSES = new Set(['CAPTURING_BASELINE', 'RUNNING', 'HEALING'])

type MutationType = 'REMOVE_FIELD' | 'RENAME_FIELD' | 'CHANGE_VALUE'

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  CAPTURING_BASELINE: { label: 'CAPTURING BASELINE', color: '#ffb84d', bg: 'rgba(255,184,77,0.12)' },
  READY: { label: 'ARMED', color: '#7dd3a8', bg: 'rgba(125,211,168,0.1)' },
  RUNNING: { label: 'TEST RUNNING', color: '#ffb84d', bg: 'rgba(255,184,77,0.12)' },
  HEALING: { label: 'BRIGHT DATA HEALING', color: '#ff3b3b', bg: 'rgba(255,59,59,0.14)' },
  HEALTHY_PASS: { label: 'VERIFIED · LEGITIMATE CHANGE', color: '#7dd3a8', bg: 'rgba(125,211,168,0.1)' },
  ANOMALY_DETECTED: { label: 'ANOMALY FLAGGED · DEGRADED', color: '#ffb84d', bg: 'rgba(255,184,77,0.14)' },
  RECOVERED: { label: 'SOURCE RECOVERED', color: '#7dd3a8', bg: 'rgba(125,211,168,0.12)' },
  HEAL_FAILED: { label: 'HEALING FAILED', color: '#ff3b3b', bg: 'rgba(255,59,59,0.16)' },
  SESSION_FAILED: { label: 'SESSION FAILED', color: '#ff3b3b', bg: 'rgba(255,59,59,0.16)' },
}

const LEVEL_COLOR: Record<string, string> = {
  info: 'rgba(255,255,255,0.55)',
  success: '#7dd3a8',
  warn: '#ffb84d',
  error: '#ff5c5c',
  heal: '#ff3b3b',
}

const CSS = `
.lab-root{min-height:100vh;background:#050607;color:#fff;font-family:var(--font-inter),'Inter',sans-serif;padding:clamp(20px,2vw,40px) clamp(24px,4vw,72px);}
.lab-top{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:clamp(18px,2vw,30px);flex-wrap:wrap;}
.lab-brand{display:flex;align-items:center;gap:10px;cursor:pointer;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:18px;}
.lab-brand .mark{width:26px;height:26px;border:1.5px solid #fff;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:11px;}
.lab-brand .dna{color:rgba(255,255,255,0.5);font-weight:500;margin-left:-4px;}
.lab-links{display:flex;gap:22px;font-size:13.5px;color:rgba(255,255,255,0.65);}
.lab-links span{cursor:pointer;transition:color .25s;}
.lab-links span:hover{color:#ff3b3b;}
.lab-head{margin-bottom:clamp(22px,2.4vw,36px);}
.lab-eyebrow{display:inline-block;font-size:10.5px;letter-spacing:3.5px;color:#ff3b3b;border-top:1px solid #ff3b3b;border-bottom:1px solid #ff3b3b;padding:5px 0;margin-bottom:14px;}
.lab-title{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(34px,4.2vw,64px);line-height:1.02;letter-spacing:-0.02em;text-transform:uppercase;}
.lab-sub{font-size:clamp(13px,1vw,15.5px);color:rgba(255,255,255,0.6);max-width:72ch;line-height:1.6;margin-top:10px;}
.lab-sub b{color:#fff;font-weight:600;}
.lab-controls{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:clamp(18px,2vw,28px);}
.seg{display:flex;border:1px solid rgba(255,255,255,0.14);border-radius:999px;overflow:hidden;}
.seg button{background:transparent;border:none;color:rgba(255,255,255,0.6);font-family:inherit;font-size:13px;font-weight:600;padding:9px 20px;cursor:pointer;transition:all .25s;}
.seg button.on{background:#ff3b3b;color:#fff;}
.lab-start{background:#fff;color:#0a0a0a;border:none;border-radius:999px;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:600;font-size:13.5px;padding:10px 24px;cursor:pointer;display:inline-flex;align-items:center;gap:8px;transition:all .3s;}
.lab-start:hover:not(:disabled){background:#ff3b3b;color:#fff;box-shadow:0 0 24px rgba(255,59,59,0.45);}
.lab-start:disabled{opacity:.35;cursor:not-allowed;}
.lab-note{font-size:12px;color:rgba(255,255,255,0.45);max-width:52ch;line-height:1.5;}
.lab-grid{display:grid;grid-template-columns:minmax(300px,1fr) minmax(320px,1.1fr) minmax(340px,1.2fr);gap:clamp(14px,1.4vw,22px);align-items:start;}
@media (max-width:1100px){.lab-grid{grid-template-columns:1fr;}}
.panel{background:#0b0d0e;border:1px solid rgba(255,255,255,0.09);border-radius:16px;padding:clamp(16px,1.4vw,24px);min-height:420px;display:flex;flex-direction:column;}
.panel-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;}
.panel-tag{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;font-weight:700;letter-spacing:1.5px;color:rgba(255,255,255,0.45);}
.panel-live{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;letter-spacing:1px;color:#7dd3a8;display:flex;align-items:center;gap:6px;}
.panel-live::before{content:"";width:7px;height:7px;border-radius:50%;background:#7dd3a8;animation:pulse-dot 1.6s ease-in-out infinite;}
@keyframes pulse-dot{0%,100%{opacity:1;}50%{opacity:.25;}}
.kv{display:flex;flex-direction:column;gap:11px;}
.kv-row{border-left:2px solid rgba(255,59,59,0.55);padding:2px 0 2px 12px;}
.kv-k{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;letter-spacing:1.2px;color:rgba(255,255,255,0.4);text-transform:uppercase;margin-bottom:3px;}
.kv-v{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:12.5px;color:#e8eae6;word-break:break-all;line-height:1.5;}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;}
.chip{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;color:#cfd3cc;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);border-radius:6px;padding:3px 8px;}
.baseline-card{background:rgba(125,211,168,0.06);border:1px solid rgba(125,211,168,0.25);border-radius:12px;padding:14px 16px;margin-bottom:16px;}
.baseline-price{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(26px,2.6vw,40px);color:#fff;}
.baseline-meta{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11px;color:rgba(255,255,255,0.55);margin-top:6px;line-height:1.6;word-break:break-all;}
.status-banner{border-radius:12px;padding:14px 18px;margin-bottom:16px;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:15px;letter-spacing:.5px;text-transform:uppercase;display:flex;align-items:center;gap:10px;}
.editor-form{display:flex;flex-direction:column;gap:13px;}
.field-label{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;letter-spacing:1.5px;color:rgba(255,255,255,0.45);text-transform:uppercase;margin-bottom:6px;}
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

  const runTest = async () => {
    if (!session) return
    setRunningTest(true)
    setError(null)
    try {
      const res = await fetch('/api/lab/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: session.id, mutation: { type: mutType, field, value: value ? Number(value) : undefined } }),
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

  const rawFields = session?.baseline?.raw ? Object.keys(session.baseline.raw).filter((k) => !['product_url', 'product_page_url'].includes(k)) : []
  const busy = starting || runningTest || (!!session && ACTIVE_STATUSES.has(session.status))
  const statusMeta = session ? STATUS_META[session.status] : null

  return (
    <div className="lab-root">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="lab-top">
        <div className="lab-brand" onClick={() => (window.location.href = '/')}>
          <span className="mark">::</span>
          <span>PUL<span className="dna">SE</span></span>
        </div>
        <div className="lab-links">
          <span onClick={() => (window.location.href = '/monitor')}>Search</span>
          <span onClick={() => (window.location.href = '/observatory')}>Healing Observatory</span>
          <span onClick={() => (window.location.href = '/monitors')}>History</span>
        </div>
      </div>

      <div className="lab-head">
        <div className="lab-eyebrow">| &nbsp;RESILIENCE LAB&nbsp; |</div>
        <h1 className="lab-title">Break It.<br />Watch It Heal.</h1>
        <p className="lab-sub">
          This is <b>production mutation mode</b>: PULSE captures a real baseline with the live production collector,
          you corrupt the extraction output like a real site change would, and the result flows through the{' '}
          <b>exact same validation and healing pipeline as production</b>. Healing runs on an isolated lab collector —
          production is never modified.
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
          Baseline uses the REAL collector against the live site. First-time lab-collector provisioning can take a few
          minutes; later sessions reuse it instantly.
        </div>
      </div>

      {error && <div className="err-line">⚠ {error}</div>}

      <div className="lab-grid">
        {/* LEFT: PRODUCTION PIPELINE CONTRACT */}
        <div className="panel">
          <div className="panel-head">
            <span className="panel-tag">PRODUCTION PIPELINE CONTRACT</span>
            {session?.baseline && <span className="panel-live">LIVE</span>}
          </div>
          {!session?.contract ? (
            <div className="empty">
              Start a session to load the real pipeline contract:<br />collector IDs, extraction prompt, adapter mapping and the validation schema — read from runtime, not mocked.
            </div>
          ) : (
            <div className="kv">
              <div className="kv-row">
                <div className="kv-k">Production Collector (read-only)</div>
                <div className="kv-v">{session.productionCollectorId || '…'}</div>
              </div>
              <div className="kv-row">
                <div className="kv-k">Isolated Lab Clone (healing target)</div>
                <div className="kv-v">{session.labCollectorId ?? 'provisioning…'}</div>
              </div>
              <div className="kv-row">
                <div className="kv-k">Target URL ({session.contract.adapterSourceName})</div>
                <div className="kv-v">{session.contract.targetUrl}</div>
              </div>
              <div className="kv-row">
                <div className="kv-k">Extraction Description sent to Bright Data</div>
                <div className="kv-v">&ldquo;{session.contract.extractionDescription}&rdquo;</div>
              </div>
              <div className="kv-row">
                <div className="kv-k">Validation Schema (zod · required fields)</div>
                <div className="chips">
                  {session.contract.zodFields.map((f) => (
                    <span key={f} className="chip">{f}</span>
                  ))}
                </div>
              </div>
              <div className="kv-row">
                <div className="kv-k">Anomaly Rule</div>
                <div className="kv-v">{session.contract.anomalyRule}</div>
              </div>
            </div>
          )}
        </div>

        {/* CENTER: EDITOR */}
        <div className="panel">
          <div className="panel-head">
            <span className="panel-tag">MUTATION EDITOR</span>
          </div>

          {session?.baseline && (
            <div className="baseline-card">
              <div style={{ fontSize: 10, letterSpacing: 2, fontFamily: 'ui-monospace, monospace', color: 'rgba(255,255,255,0.45)', marginBottom: 6 }}>
                REAL BASELINE — captured {new Date(session.baseline.capturedAt).toLocaleTimeString()} in {(session.baseline.durationMs / 1000).toFixed(1)}s
              </div>
              <div className="baseline-price">
                ₹{session.baseline.normalized.price?.toLocaleString?.() ?? session.baseline.normalized.price}
                <span style={{ fontSize: '0.4em', color: 'rgba(255,255,255,0.5)', fontWeight: 400 }}> {session.baseline.normalized.currency} · {session.baseline.normalized.availability.replace(/_/g, ' ')}</span>
              </div>
              <div className="baseline-meta">{session.baseline.normalized.productName}</div>
            </div>
          )}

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
                <div className="field-label">Simulate a site change</div>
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
                  <div className="field-label">New price value (try a legit dip, then a suspicious crash)</div>
                  <input type="number" inputMode="decimal" placeholder="e.g. 1099 or 99" value={value} onChange={(e) => setValue(e.target.value)} />
                </div>
              )}
              <button className="run-btn" onClick={runTest} disabled={busy}>
                {runningTest ? 'Running…' : session.status === 'HEALING' ? 'Healing in progress…' : 'Inject & Run ▸'}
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
              Every step of the pipeline will appear here in real time:<br />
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
