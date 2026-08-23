'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

/**
 * Mobile landing — portrait phones get their own designed experience instead
 * of a squeezed desktop cinematic. Native scrolling, IntersectionObserver
 * reveals (transform/opacity only), thumb-reachable search. The desktop
 * scroll-cinema stays untouched for landscape/larger screens.
 */

const SUGGESTED_SEARCHES = ['Samsung Galaxy S26 Ultra', 'iPhone 17 Pro', 'PS5 Slim', 'AirPods Pro 3']

const HOW_STEPS = [
  { n: '01', t: 'Search', d: 'Type any product — PULSE fans out across Amazon, Flipkart and the open web through real Bright Data collectors.' },
  { n: '02', t: 'Monitor', d: 'One tap locks onto the exact listing with its own dedicated collector and captures the first verified price.' },
  { n: '03', t: 'Detect', d: 'Every run passes a strict schema plus anomaly rules before it counts. Breakage is caught on record, in seconds.' },
  { n: '04', t: 'Heal', d: 'When extraction breaks, Bright Data rebuilds the collector, re-runs the page and re-validates — automatically.' },
  { n: '05', t: 'Trust', d: 'Only verified observations reach your charts and alerts. Every break and recovery is on permanent record.' },
]

const CSS = `
.ml-root{min-height:100vh;background:#050607;color:#fff;font-family:var(--font-inter),'Inter',sans-serif;overflow-x:hidden;-webkit-tap-highlight-color:transparent;}
.ml-bar{position:sticky;top:0;z-index:40;display:flex;align-items:center;justify-content:space-between;padding:14px 18px;background:rgba(5,6,7,0.85);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid rgba(255,255,255,0.08);}
.ml-logo{display:flex;align-items:center;gap:8px;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:17px;letter-spacing:.5px;color:#fff;}
.ml-logo .mark{width:24px;height:24px;border:1.5px solid #fff;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:10px;}
.ml-logo .dna{color:rgba(255,255,255,0.5);font-weight:500;margin-left:-2px;}
.ml-bar-links{display:flex;gap:clamp(10px,3vw,16px);font-size:clamp(11px,3vw,12.5px);color:rgba(255,255,255,0.72);}
.ml-bar-links a{color:inherit;text-decoration:none;padding:6px 0;white-space:nowrap;}
.ml-bar-links a.hot{color:#ff3b3b;font-weight:600;}
@media(max-width:350px){.ml-bar-links a:not(.hot){display:none;}}
.ml-hero{padding:clamp(44px,10vh,84px) 22px 40px;position:relative;}
.ml-hero::before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse 90% 55% at 50% -5%,rgba(255,59,59,0.16),transparent 62%);pointer-events:none;}
.ml-eyebrow{display:inline-block;font-size:10px;letter-spacing:3.2px;color:rgba(255,255,255,0.6);border-top:1px solid rgba(255,255,255,0.25);border-bottom:1px solid rgba(255,255,255,0.25);padding:5px 0;margin-bottom:22px;}
.ml-h1{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(38px,11.5vw,56px);line-height:1.04;letter-spacing:-0.5px;text-transform:uppercase;}
.ml-h1 .red{color:#ff3b3b;}
.ml-sub{font-size:15px;line-height:1.65;color:rgba(255,255,255,0.62);margin-top:16px;max-width:34ch;}
.ml-cta-row{display:flex;flex-direction:column;gap:12px;margin-top:28px;}
.ml-cta{display:flex;align-items:center;justify-content:center;gap:10px;background:#ff3b3b;color:#fff;border:none;border-radius:999px;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:15px;letter-spacing:.3px;padding:15px 22px;text-decoration:none;box-shadow:0 0 30px rgba(255,59,59,0.35);transition:transform .2s,box-shadow .3s;}
.ml-cta:active{transform:scale(.97);}
.ml-cta.alt{background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.2);box-shadow:none;color:#fff;font-weight:600;}
.ml-panel{margin:26px 18px 0;border:1px solid rgba(255,59,59,0.35);background:rgba(255,59,59,0.05);border-radius:16px;padding:16px;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11.5px;line-height:1.8;color:rgba(255,255,255,0.66);}
.ml-panel .t{font-size:9.5px;letter-spacing:2.4px;color:#ff3b3b;display:flex;align-items:center;gap:8px;margin-bottom:10px;}
.ml-panel .dot{width:6px;height:6px;border-radius:50%;background:#ff3b3b;animation:ml-blink 1.1s ease-in-out infinite;}
@keyframes ml-blink{0%,100%{opacity:1;}50%{opacity:.25;}}
.ml-panel .row{display:flex;justify-content:space-between;gap:14px;border-bottom:1px dashed rgba(255,255,255,0.1);padding:4px 0;}
.ml-panel .row:last-child{border-bottom:none;}
.ml-panel .bad{color:#ff5c5c;}
.ml-bridge{padding:clamp(56px,12vh,96px) 22px;text-align:left;}
.ml-bridge span{display:block;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(34px,10vw,52px);line-height:1.06;text-transform:uppercase;letter-spacing:-0.5px;}
.ml-bridge .dim{color:rgba(255,255,255,0.32);}
.ml-bridge .accent{color:#ff1a1a;}
.ml-cards{display:flex;flex-direction:column;gap:14px;padding:0 18px;}
.ml-card{border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.03);border-radius:18px;padding:20px;}
.ml-card .k{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:9.5px;letter-spacing:2.4px;color:rgba(255,255,255,0.45);margin-bottom:10px;}
.ml-card h3{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:600;font-size:19px;margin:0 0 8px;}
.ml-card p{font-size:13.5px;line-height:1.65;color:rgba(255,255,255,0.6);margin:0;}
.ml-card.heal{border-color:rgba(46,229,107,0.3);background:rgba(46,229,107,0.04);}
.ml-card.heal .k{color:rgba(46,229,107,0.75);}
.ml-how{padding:clamp(52px,11vh,88px) 18px 8px;}
.ml-how .k{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;letter-spacing:3px;color:#2ee56b;margin-bottom:14px;}
.ml-how h2{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(30px,8.5vw,44px);line-height:1.05;text-transform:uppercase;margin:0 0 26px;}
.ml-step{display:flex;gap:14px;padding:16px 0;border-top:1px solid rgba(255,255,255,0.09);}
.ml-step .n{flex:none;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11px;font-weight:700;color:#ff3b3b;padding-top:3px;}
.ml-step h4{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:600;font-size:15.5px;margin:0 0 5px;}
.ml-step p{font-size:13px;line-height:1.6;color:rgba(255,255,255,0.58);margin:0;}
.ml-final{margin-top:clamp(48px,10vh,80px);padding:clamp(40px,9vh,72px) 20px clamp(48px,10vh,80px);background:radial-gradient(ellipse 100% 60% at 50% 0%,rgba(255,59,59,0.12),transparent 60%),#070808;border-top:1px solid rgba(255,255,255,0.08);text-align:center;}
.ml-final-title{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(44px,13vw,72px);letter-spacing:clamp(4px,2vw,12px);text-transform:uppercase;line-height:1;}
.ml-final-title .red{color:#ff3b3b;}
.ml-final-sub{font-size:11px;letter-spacing:2.6px;text-transform:uppercase;color:rgba(255,255,255,0.55);margin:14px 0 26px;}
.ml-search{display:flex;align-items:center;gap:8px;background:rgba(8,8,10,0.7);border:1px solid rgba(255,255,255,0.16);border-radius:999px;padding:8px 8px 8px 16px;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 16px 44px -18px rgba(0,0,0,0.9);}
.ml-search:focus-within{border-color:rgba(255,59,59,0.55);}
.ml-search .ico{flex:none;width:30px;height:30px;border-radius:50%;background:linear-gradient(135deg,#ff3b3b,#ff1a1a);display:flex;align-items:center;justify-content:center;font-size:14px;color:#fff;}
.ml-search input{flex:1;min-width:0;background:transparent;border:none;outline:none;color:#fff;font-size:15px;font-family:inherit;padding:6px 2px;}
.ml-search input::placeholder{color:rgba(255,255,255,0.38);}
.ml-search button{flex:none;background:rgba(255,255,255,0.09);border:1px solid rgba(255,255,255,0.16);border-radius:999px;color:#fff;font-family:var(--font-poppins),'Poppins',sans-serif;font-size:13px;font-weight:600;padding:10px 16px;}
.ml-search button:active{transform:scale(.96);}
.ml-chips{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:18px;}
.ml-chip{font-size:12px;color:rgba(255,255,255,0.66);background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);border-radius:999px;padding:8px 14px;}
.ml-chip:active{background:rgba(255,59,59,0.15);border-color:rgba(255,59,59,0.5);}
.ml-foot{display:flex;flex-wrap:wrap;gap:18px;justify-content:center;padding:30px 18px 44px;border-top:1px solid rgba(255,255,255,0.07);font-size:12.5px;color:rgba(255,255,255,0.55);}
.ml-foot a{color:inherit;text-decoration:none;padding:8px 4px;}
.ml-reveal{opacity:0;transform:translateY(22px);transition:opacity .7s cubic-bezier(.22,1,.36,1),transform .7s cubic-bezier(.22,1,.36,1);}
.ml-reveal.show{opacity:1;transform:translateY(0);}
@media (prefers-reduced-motion: reduce){.ml-reveal{transition:none;opacity:1;transform:none;}}
`

function Reveal({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          // isIntersecting covers normal scrolling; boundingClientRect.top < 0
          // catches elements an instant anchor jump left ABOVE the viewport,
          // so scrolling back up never shows a black gap.
          if (e.isIntersecting || e.boundingClientRect.top < 0) {
            el.style.transitionDelay = `${delay}ms`
            el.classList.add('show')
            io.disconnect()
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px' }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [delay])
  return <div ref={ref} className="ml-reveal">{children}</div>
}

export default function MobileLanding() {
  const router = useRouter()
  const [query, setQuery] = useState('')

  const go = (q?: string) => {
    const term = (q ?? query).trim()
    if (!term) return
    router.push(`/monitor?q=${encodeURIComponent(term)}`)
  }

  return (
    <div className="ml-root">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      <header className="ml-bar">
        <div className="ml-logo" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <span className="mark">::</span>
          <span>PUL<span className="dna">SE</span></span>
        </div>
        <nav className="ml-bar-links">
          <a href="/monitors">Monitors</a>
          <a href="/lab">Lab</a>
          <a href="/observatory">Observatory</a>
          <a href="#monitor" className="hot">Start</a>
        </nav>
      </header>

      <section className="ml-hero">
        <Reveal>
          <div className="ml-eyebrow">| &nbsp;LIVE PRICE INTELLIGENCE&nbsp; |</div>
          <h1 className="ml-h1">
            THE WEB<br />CHANGES<br /><span className="red">EVERY DAY.</span>
          </h1>
          <p className="ml-sub">
            Pages change. Selectors move. Data disappears. PULSE detects the breakage,
            heals the scraper, and proves the data before you ever see it.
          </p>
        </Reveal>
        <Reveal delay={120}>
          <div className="ml-cta-row">
            <a className="ml-cta" href="#monitor">Start Monitoring ↗</a>
            <a className="ml-cta alt" href="/lab">Watch a scraper heal — Resilience Lab</a>
          </div>
        </Reveal>
        <Reveal delay={200}>
          <div className="ml-panel">
            <div className="t"><span className="dot" />WHAT BREAKAGE LOOKS LIKE</div>
            <div className="row"><span>product_name</span><span>&ldquo;xxxx xxxx xxxx&rdquo;</span></div>
            <div className="row"><span>price</span><span className="bad">— NOT FOUND</span></div>
            <div className="row"><span>selector</span><span className="bad">.a-price-whole × GONE</span></div>
            <div className="row"><span>status</span><span className="bad">UNUSABLE DATA</span></div>
          </div>
        </Reveal>
      </section>

      <section className="ml-bridge">
        <Reveal>
          <span className="dim">THIS</span>
          <span className="dim">IS WHERE</span>
          <span className="accent">PULSE</span>
          <span>COMES IN.</span>
        </Reveal>
      </section>

      <section className="ml-cards">
        <Reveal>
          <div className="ml-card">
            <div className="k">PULSE DETECTS</div>
            <h3>Set It. Forget It. Get Notified.</h3>
            <p>
              Pick any product and PULSE watches it around the clock — every price run
              through strict validation before you ever see it. No stale numbers, no silent failures.
            </p>
          </div>
        </Reveal>
        <Reveal delay={100}>
          <div className="ml-card heal">
            <div className="k">BRIGHT DATA HEALS</div>
            <h3>When a Scraper Dies, PULSE Rebuilds It</h3>
            <p>
              The moment extraction breaks, Bright Data&apos;s healing workflow repairs the
              collector, re-runs the page and re-validates on its own. You watch the recovery happen.
            </p>
          </div>
        </Reveal>
      </section>

      <section className="ml-how">
        <Reveal>
          <div className="k">| &nbsp;THE LOOP&nbsp; |</div>
          <h2>How It Works</h2>
        </Reveal>
        {HOW_STEPS.map((s, i) => (
          <Reveal key={s.n} delay={i * 60}>
            <div className="ml-step">
              <span className="n">{s.n}</span>
              <div>
                <h4>{s.t}</h4>
                <p>{s.d}</p>
              </div>
            </div>
          </Reveal>
        ))}
        <Reveal>
          <div style={{ paddingTop: 18 }}>
            <a className="ml-cta alt" href="/how-it-works" style={{ display: 'flex' }}>Read the full 7-step loop ↗</a>
          </div>
        </Reveal>
      </section>

      <section className="ml-final" id="monitor">
        <Reveal>
          <div className="ml-final-title">PUL<span className="red">SE</span></div>
          <div className="ml-final-sub">Data you can trust. Even when the web changes.</div>
          <form
            className="ml-search"
            onSubmit={(e) => { e.preventDefault(); go() }}
          >
            <span className="ico">⌕</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any product…"
              aria-label="Search product to monitor"
              enterKeyHint="search"
            />
            <button type="submit">Go ↗</button>
          </form>
          <div className="ml-chips">
            {SUGGESTED_SEARCHES.map((s) => (
              <button key={s} type="button" className="ml-chip" onClick={() => go(s)}>{s}</button>
            ))}
          </div>
        </Reveal>
      </section>

      <footer className="ml-foot">
        <a href="/monitors">My Monitors</a>
        <a href="/lab">Resilience Lab</a>
        <a href="/observatory">Observatory</a>
        <a href="/how-it-works">How It Works</a>
      </footer>
    </div>
  )
}
