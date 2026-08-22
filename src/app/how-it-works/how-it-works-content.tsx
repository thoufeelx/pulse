'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { PRODUCTION_COLLECTORS } from '@/lib/brightdata/collectors'

const shortId = (id: string) => `${id.slice(0, 6)}…${id.slice(-4)}`

const STEPS = [
  {
    id: 'collect',
    num: '01',
    title: 'COLLECT',
    lead: 'Real collectors. Real pages.',
    body: 'PULSE fans your query across Amazon, Flipkart and the open web through dedicated Bright Data scrapers — not cached feeds, not sample data. Every monitor locks onto one listing with its own collector ID you can inspect in the Resilience Lab.',
    chip: { label: 'LIVE PROOF', value: 'Every search result is fetched at request time' },
  },
  {
    id: 'validate',
    num: '02',
    title: 'VALIDATE',
    lead: 'Nothing counts until it passes the schema.',
    body: 'Each extraction is run through a strict Zod contract: product name, price as a finite number, currency, availability, image and URL. A row that cannot satisfy the schema is recorded as a failure — never silently dropped, never guessed.',
    chip: { label: 'CONTRACT', value: '13 typed fields · price must be finite > 0' },
  },
  {
    id: 'detect',
    num: '03',
    title: 'DETECT',
    lead: 'Breakage is normal. Silence is not.',
    body: 'The web changes every day — layouts shift, selectors die, prices vanish. PULSE compares every run against the schema and anomaly rules, so the moment extraction breaks it is detected on record within seconds.',
    chip: { label: 'ON RECORD', value: 'Every failure lands in the Healing Observatory' },
  },
  {
    id: 'heal',
    num: '04',
    title: 'HEAL',
    lead: 'The collector repairs itself.',
    body: 'On validation failure PULSE triggers Bright Data\u2019s healing workflow: the scraper re-reads the live page, regenerates its extraction path, and proposes a fix. You watch the repair happen — prompt, diff and approval — inside the Resilience Lab.',
    chip: { label: 'SELF-HEALING', value: 'Bright Data Scraper Studio · AI-assisted repair' },
  },
  {
    id: 'rerun',
    num: '05',
    title: 'RE-RUN',
    lead: 'A fix means nothing until it runs again.',
    body: 'The healed collector is immediately re-executed against the live page. No simulated recovery, no mocked payloads — the same URL, the same pipeline, a repaired extraction path.',
    chip: { label: 'NO SIMULATION', value: 'Healed collectors are re-run for real' },
  },
  {
    id: 'verify',
    num: '06',
    title: 'VERIFY',
    lead: 'Recovery is proven, not assumed.',
    body: 'The re-run must pass the exact same schema and anomaly rules as the original observation. Only then is the source marked RECOVERED, its health score restored, and the full break → heal → recover timeline written to the Observatory.',
    chip: { label: 'GATE', value: 'RECOVERED only after a verified re-run' },
  },
  {
    id: 'trust',
    num: '07',
    title: 'TRUST',
    lead: 'Data you can trust.',
    body: 'Charts, alerts and history are built exclusively from verified observations — each stamped with its verification time, source health and healing lineage. If PULSE shows a price, that price earned its place.',
    chip: { label: 'GUARANTEE', value: 'Verified observations only · full audit trail' },
  },
]

const CSS = `
.hiw{min-height:100vh;background:#000;color:#fff;position:relative;}
.hiw::before{content:"";position:fixed;inset:0;background:url('/last.jpeg') center/cover no-repeat;opacity:.14;pointer-events:none;}
.hiw::after{content:"";position:fixed;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.55),rgba(0,0,0,.2) 30%,rgba(0,0,0,.65));pointer-events:none;}
.hiw-inner{position:relative;z-index:1;max-width:1200px;margin:0 auto;padding:clamp(80px,10vh,140px) clamp(20px,4vw,48px) 120px;}
.hiw-head{margin-bottom:clamp(56px,8vh,110px);}
.hiw-eyebrow{font-size:clamp(10px,0.75vw,13px);letter-spacing:.35em;color:var(--hiw-green,#2ee56b);border-top:1px solid rgba(46,229,107,.4);border-bottom:1px solid rgba(46,229,107,.4);display:inline-block;padding:6px 0;margin-bottom:28px;}
.hiw-title{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(40px,5.5vw,96px);line-height:1;letter-spacing:-1px;text-transform:uppercase;}
.hiw-sub{font-family:var(--font-inter),'Inter',sans-serif;color:rgba(255,255,255,.62);font-size:clamp(14px,1.05vw,18px);max-width:52ch;line-height:1.7;margin-top:22px;}
.hiw-steps{display:flex;flex-direction:column;gap:0;}
.hiw-step{min-height:82vh;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(28px,4vw,72px);align-content:center;scroll-margin-top:12vh;}
.hiw-num{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:12px;letter-spacing:.3em;color:var(--hiw-green,#2ee56b);}
.hiw-step-title{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(34px,4vw,68px);line-height:1;text-transform:uppercase;margin:10px 0 14px;}
.hiw-lead{font-family:var(--font-inter),'Inter',sans-serif;font-size:clamp(15px,1.15vw,19px);color:#fff;line-height:1.5;}
.hiw-body{font-family:var(--font-inter),'Inter',sans-serif;font-size:clamp(13px,0.95vw,15.5px);color:rgba(255,255,255,.6);line-height:1.75;margin-top:14px;max-width:54ch;}
.hiw-chip{display:inline-flex;align-items:center;gap:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);border-radius:999px;padding:9px 18px;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11px;letter-spacing:.08em;color:rgba(255,255,255,.75);}
.hiw-chip b{color:var(--hiw-green,#2ee56b);font-weight:600;}
.hiw-panel{border:1px solid rgba(255,255,255,.1);background:rgba(0,0,0,.5);backdrop-filter:blur(8px);padding:clamp(18px,1.6vw,28px);font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:12px;line-height:2;color:rgba(255,255,255,.66);}
.hiw-panel .row{display:flex;justify-content:space-between;gap:16px;border-bottom:1px dashed rgba(255,255,255,.08);padding:2px 0;}
.hiw-panel .row:last-child{border-bottom:none;}
.hiw-panel .ok{color:var(--hiw-green,#2ee56b);}
.hiw-panel .bad{color:#ff3b3b;}
.hiw-panel .ptitle{letter-spacing:.3em;font-size:10px;color:rgba(255,255,255,.45);margin-bottom:10px;}
.hiw-nav{position:fixed;right:clamp(14px,2vw,36px);top:50%;transform:translateY(-50%);z-index:5;display:flex;flex-direction:column;gap:14px;}
.hiw-nav a{display:flex;align-items:center;gap:9px;text-decoration:none;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;letter-spacing:.18em;color:rgba(255,255,255,.38);transition:color .25s;}
.hiw-nav a .bar{width:18px;height:1.5px;background:rgba(255,255,255,.25);transition:width .3s cubic-bezier(.22,1,.36,1),background .3s;}
.hiw-nav a.on{color:#fff;}
.hiw-nav a.on .bar{width:34px;background:var(--hiw-green,#2ee56b);}
.hiw-nav a:hover{color:#fff;}
.hiw-cta{margin-top:clamp(80px,12vh,140px);display:flex;flex-wrap:wrap;gap:16px;align-items:center;}
.hiw-btn{display:inline-flex;align-items:center;gap:10px;background:#fff;color:#0c0f0d;padding:7px 7px 7px 24px;border-radius:30px;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:600;font-size:14px;text-decoration:none;transition:background .3s,color .3s,box-shadow .3s;}
.hiw-btn:hover{background:var(--hiw-green,#2ee56b);color:#04170b;box-shadow:0 0 30px rgba(46,229,107,.35);}
.hiw-btn.alt{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.25);padding:6px 22px;}
.hiw-btn.alt:hover{border-color:#fff;background:rgba(255,255,255,.06);box-shadow:none;}
@media (max-width:900px){
  .hiw-step{grid-template-columns:1fr;}
  .hiw-nav{display:none;}
}
`

const PANELS: Record<string, { title: string; rows: [string, string, 'ok' | 'bad'][] }> = {
  collect: {
    title: 'SOURCE REGISTRY',
    // Real production collector IDs — same constants the pipeline and Lab use
    rows: [
      ['amazon.in', `collector ${shortId(PRODUCTION_COLLECTORS.AMAZON)}`, 'ok'],
      ['flipkart.com', `collector ${shortId(PRODUCTION_COLLECTORS.FLIPKART)}`, 'ok'],
      ['open web', `collector ${shortId(PRODUCTION_COLLECTORS.WEB)}`, 'ok'],
    ],
  },
  validate: {
    title: 'SCHEMA CONTRACT',
    rows: [
      ['price', 'finite number > 0', 'ok'],
      ['currency', 'ISO-4217', 'ok'],
      ['availability', 'enum(stock)', 'ok'],
      ['raw garbage row', 'rejected + logged', 'bad'],
    ],
  },
  detect: {
    title: 'ANOMALY WATCH',
    rows: [
      ['selector died', 'DETECTED', 'bad'],
      ['price vanished', 'DETECTED', 'bad'],
      ['schema mismatch', 'DETECTED', 'bad'],
    ],
  },
  heal: {
    title: 'HEALING WORKFLOW',
    rows: [
      ['diagnose page', 'AI re-read', 'ok'],
      ['regenerate path', 'new selectors', 'ok'],
      ['propose fix', 'await approval', 'ok'],
    ],
  },
  rerun: {
    title: 'EXECUTION',
    rows: [
      ['same url', 're-run now', 'ok'],
      ['mocked data', 'none', 'ok'],
    ],
  },
  verify: {
    title: 'VERIFICATION GATE',
    rows: [
      ['schema pass', 'required', 'ok'],
      ['anomaly clean', 'required', 'ok'],
      ['status', 'RECOVERED', 'ok'],
    ],
  },
  trust: {
    title: 'OBSERVATION LEDGER',
    rows: [
      ['verified stamp', 'every record', 'ok'],
      ['healing lineage', 'preserved', 'ok'],
      ['unverified data', 'never shown', 'bad'],
    ],
  },
}

export default function HowItWorksContent() {
  const [active, setActive] = useState(STEPS[0].id)
  const observedRef = useRef<HTMLDivElement>(null)

  const scrollToStep = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault()
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id)
        }
      },
      { rootMargin: '-35% 0px -55% 0px' }
    )
    if (observedRef.current) {
      observedRef.current.querySelectorAll<HTMLElement>('.hiw-step[id]').forEach((el) => observer.observe(el))
    }

    // Step-by-step pacing: one gesture advances exactly one chapter (smooth,
    // locked while gliding); native scrolling takes over at the intro, between
    // the last step and the closing CTA, and on touch/reduced-motion devices.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return () => observer.disconnect()
    }

    let lockedUntil = 0
    let accum = 0
    let releaseAccum = 0
    const THRESHOLD = 140 // one deliberate gesture per chapter — light scrolls never skip
    const RELEASE_AFTER = 300 // extra push at the last step frees native scrolling

    const stepEls = () => Array.from(document.querySelectorAll<HTMLElement>('.hiw-step[id]'))

    const currentIndex = (): number => {
      const els = stepEls()
      if (!els.length) return -1
      const mid = window.scrollY + window.innerHeight * 0.45
      let best = 0
      let bestDist = Infinity
      els.forEach((el, i) => {
        const center = el.offsetTop + el.offsetHeight / 2
        const dist = Math.abs(center - mid)
        if (dist < bestDist) { bestDist = dist; best = i }
      })
      return best
    }

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.defaultPrevented) return
      const els = stepEls()
      if (!els.length) return
      if (Date.now() < lockedUntil) { e.preventDefault(); accum = 0; return }

      const cur = currentIndex()
      const delta = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaY
      accum += delta

      // Native escape hatches: scrolling up from the first step returns to the
      // intro; holding down at the last step releases into the closing CTA.
      if (cur <= 0 && accum < 0) { accum = 0; return }
      if (cur >= els.length - 1 && accum > 0) {
        releaseAccum += delta
        if (releaseAccum > RELEASE_AFTER) { accum = 0; releaseAccum = 0; return }
        e.preventDefault()
        return
      }
      releaseAccum = 0

      if (Math.abs(accum) < THRESHOLD) { e.preventDefault(); return }

      const target = cur + (accum > 0 ? 1 : -1)
      accum = 0
      if (target < 0 || target >= els.length) return
      e.preventDefault()
      lockedUntil = Date.now() + 1050 // hold the chapter on screen while it glides
      els[target].scrollIntoView({ behavior: 'smooth', block: 'start' })
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      observer.disconnect()
      window.removeEventListener('wheel', onWheel)
    }
  }, [])

  return (
    <div className="hiw">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <nav className="hiw-nav" aria-label="Step navigator">
        {STEPS.map((s) => (
          <a key={s.id} href={`#${s.id}`} onClick={(e) => scrollToStep(e, s.id)} className={active === s.id ? 'on' : ''}>
            <span className="bar" />
            {s.num} {s.title}
          </a>
        ))}
      </nav>

      <div className="hiw-inner" ref={observedRef}>
        <header className="hiw-head">
          <div className="hiw-eyebrow">| &nbsp;THE LOOP&nbsp; |</div>
          <h1 className="hiw-title">How It<br />Works</h1>
          <p className="hiw-sub">
            Seven steps between a broken web page and a number you can trust.
            Every stage below runs for real in this product — open the Resilience
            Lab and watch the loop close itself.
          </p>
        </header>

        <div className="hiw-steps">
          {STEPS.map((s) => {
            const panel = PANELS[s.id]
            return (
              <section key={s.id} id={s.id} className="hiw-step">
                <div>
                  <div className="hiw-num">STEP {s.num} / 07</div>
                  <h2 className="hiw-step-title">{s.title}</h2>
                  <p className="hiw-lead">{s.lead}</p>
                  <p className="hiw-body">{s.body}</p>
                  <div style={{ marginTop: 22 }}>
                    <span className="hiw-chip">
                      <b>{s.chip.label}</b> {s.chip.value}
                    </span>
                  </div>
                </div>
                <div className="hiw-panel">
                  <div className="ptitle">{panel.title}</div>
                  {panel.rows.map(([k, v, tone]) => (
                    <div className="row" key={k}>
                      <span>{k}</span>
                      <span className={tone}>{v}</span>
                    </div>
                  ))}
                </div>
              </section>
            )
          })}
        </div>

        <div className="hiw-cta">
          <Link href="/" className="hiw-btn">Start Monitoring ↗</Link>
          <Link href="/lab" className="hiw-btn alt">Watch it heal — Resilience Lab</Link>
          <Link href="/observatory" className="hiw-btn alt">Healing Observatory</Link>
        </div>
      </div>
    </div>
  )
}
