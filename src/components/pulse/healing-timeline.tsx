'use client'

interface HealingEventLike {
  id: string
  trigger_reason: string
  status: string | null
  repair_approved: boolean | null
  verification_result: string | null
  started_at: string | null
  completed_at: string | null
  created_at: string
}

const CSS = `
.ht-list{display:flex;flex-direction:column;}
.ht-item{display:flex;gap:14px;position:relative;padding-bottom:18px;}
.ht-item:last-child{padding-bottom:4px;}
.ht-rail{display:flex;flex-direction:column;align-items:center;flex:none;width:14px;}
.ht-dot{width:11px;height:11px;border-radius:50%;margin-top:3px;flex:none;box-shadow:0 0 10px currentColor;}
.ht-line{width:1.5px;flex:1;background:rgba(255,255,255,0.12);margin-top:4px;}
.ht-item:last-child .ht-line{display:none;}
.ht-body{min-width:0;flex:1;}
.ht-head{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-bottom:5px;}
.ht-when{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;letter-spacing:.6px;color:rgba(255,255,255,0.42);text-transform:uppercase;}
.ht-badge{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:9px;font-weight:700;letter-spacing:1px;padding:2px 8px;border-radius:999px;border:1px solid currentColor;}
.ht-reason{font-size:13px;line-height:1.55;color:rgba(235,238,232,0.88);word-break:break-word;}
.ht-foot{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;color:rgba(255,255,255,0.4);margin-top:6px;display:flex;gap:14px;flex-wrap:wrap;}
.ht-empty{color:rgba(255,255,255,0.4);font-size:12.5px;line-height:1.7;padding:14px 2px;}
`

function stateMeta(ev: HealingEventLike): { color: string; label: string } {
  if (ev.verification_result === 'VERIFIED') return { color: '#7dd3a8', label: 'RECOVERED ✓' }
  if (ev.status === 'failed' || ev.verification_result === 'FAILED') return { color: '#ff5c5c', label: 'FAILED' }
  if (ev.status === 'completed') return { color: '#7dd3a8', label: 'COMPLETED' }
  if (ev.status === 'verification_failed') return { color: '#ffb84d', label: 'VERIFY FAILED' }
  return { color: '#ffb84d', label: (ev.status ?? 'INITIATED').toUpperCase().replace(/_/g, ' ') }
}

export function HealingTimeline({ events }: { events: HealingEventLike[] }) {
  const sorted = [...events].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))

  if (!sorted.length) {
    return (
      <div>
        <style dangerouslySetInnerHTML={{ __html: CSS }} />
        <div className="ht-empty">
          No healing events yet for this monitor — every break and automatic recovery will be recorded here in real time.
          Want to see it live? Break a scraper on purpose in the Resilience Lab.
        </div>
      </div>
    )
  }

  return (
    <div>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="ht-list">
        {sorted.map((ev) => {
          const meta = stateMeta(ev)
          const duration = ev.completed_at && ev.started_at ? `${((Date.parse(ev.completed_at) - Date.parse(ev.started_at)) / 1000).toFixed(1)}s` : null
          return (
            <div key={ev.id} className="ht-item">
              <div className="ht-rail">
                <span className="ht-dot" style={{ background: meta.color, color: meta.color }} />
                <span className="ht-line" />
              </div>
              <div className="ht-body">
                <div className="ht-head">
                  <span className="ht-when">{new Date(ev.created_at).toLocaleString()}</span>
                  <span className="ht-badge" style={{ color: meta.color }}>{meta.label}</span>
                  {!!ev.repair_approved && (
                    <span className="ht-badge" style={{ color: '#7dd3a8' }}>REPAIR APPROVED</span>
                  )}
                </div>
                <div className="ht-reason">{ev.trigger_reason}</div>
                <div className="ht-foot">
                  {duration && <span>DURATION {duration}</span>}
                  {ev.verification_result && <span>RE-VALIDATION {ev.verification_result}</span>}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
