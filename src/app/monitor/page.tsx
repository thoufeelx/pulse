'use client'

import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Loader2, Star, ExternalLink, Search, ArrowLeft, Package, History } from 'lucide-react'
import { formatPrice } from '@/lib/utils'
import { buildRetailerSearchUrl } from '@/lib/retailers'

interface SearchResult {
  name: string
  price: number
  currency: string
  imageUrl?: string
  retailer: string
  retailerType: 'AMAZON' | 'FLIPKART' | 'WEB'
  rating?: number
  reviews?: number
  productUrl?: string
  specs?: string[]
}

const RETAILER_FAVICON = (domain: string) => `https://www.google.com/s2/favicons?domain=${domain}&sz=64`

function retailerDomain(retailer: string): string {
  const map: Record<string, string> = { Amazon: 'amazon.in', Flipkart: 'flipkart.com', Croma: 'croma.com', Samsung: 'samsung.com' }
  return map[retailer] || 'google.com'
}

function MonitorSearch() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialQuery = searchParams.get('q') || ''

  const [query, setQuery] = useState(initialQuery)
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const reqIdRef = useRef(0)

  const handleSearch = useCallback(async (q: string) => {
    const queryTrim = q.trim()
    if (!queryTrim) return
    const reqId = ++reqIdRef.current
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/products?q=${encodeURIComponent(queryTrim)}`)
      const text = await res.text()
      let data: unknown = null
      try { data = text ? JSON.parse(text) : null } catch { data = null }
      if (reqId !== reqIdRef.current) return
      if (!res.ok || !Array.isArray(data)) throw new Error('Search failed, please try again')
      setResults(data as SearchResult[])
    } catch (e) {
      if (reqId !== reqIdRef.current) return
      setError(e instanceof Error ? e.message : 'Search failed, please try again')
      setResults([])
    } finally {
      if (reqId === reqIdRef.current) {
        setSearched(true)
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    if (initialQuery) handleSearch(initialQuery)
  }, [initialQuery, handleSearch])

  const handleMonitor = async (product: SearchResult) => {
    setCreating(product.name)
    setError(null)
    try {
      const res = await fetch('/api/monitors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product: { name: product.name, brand: product.name.split(' ')[0], imageUrl: product.imageUrl },
          source: {
            retailer: product.retailer,
            retailerType: product.retailerType,
            productUrl: product.productUrl || undefined,
            price: product.price,
            imageUrl: product.imageUrl,
          },
          frequencyMinutes: 1440,
          country: 'IN',
        }),
      })
      const text = await res.text()
      let data: unknown = null
      try { data = text ? JSON.parse(text) : null } catch { data = null }
      if (!res.ok) {
        const errMsg = data && typeof data === 'object' && 'error' in data ? String(data.error) : `HTTP ${res.status}`
        throw new Error(errMsg)
      }
      if (!data || typeof data !== 'object' || !('monitor' in data)) throw new Error('Invalid response from server')
      router.push(`/monitor/${(data as { monitor: { id: string } }).monitor.id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start monitoring, please try again')
      setCreating(null)
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = query.trim()
    if (!q) return
    // The URL-driven effect owns fetching. Only fetch directly when the URL
    // would not change (same query), otherwise we fire two concurrent requests
    // and the slower one overwrites the results with a different retailer set.
    const current = searchParams.get('q') || ''
    router.push(`/monitor?q=${encodeURIComponent(q)}`)
    if (current === q) handleSearch(q)
  }

  return (
    <div className="mm-root">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      <div className="mm-bg" aria-hidden="true">
        <img src="/last.webp" alt="" draggable={false} />
        <div className="mm-bg-veil" />
      </div>

      <header className="mm-header">
        <Link href="/" className="mm-word">PULSE</Link>
        <div className="mm-header-right">
          <Link href="/monitors" className="mm-monitors-btn">
            <History className="mm-monitors-icon" />
            My Monitors
          </Link>
          <Link href="/" className="mm-home">
            <ArrowLeft className="mm-home-icon" />
            Back to home
          </Link>
        </div>
      </header>

      <main className="mm-main">
        <div className="mm-hero">
          <form className="mm-search" onSubmit={submit}>
            <Search className="mm-search-icon" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any product… e.g. Samsung Galaxy S26 Ultra"
              aria-label="Search product to monitor"
              autoFocus
            />
            <button type="submit" className="mm-search-go" disabled={loading}>
              {loading ? <Loader2 className="mm-spin" /> : 'Search'}
            </button>
          </form>
        </div>

        {error && (
          <div className="mm-error">
            {error}
          </div>
        )}

        {loading && (
          <div className="mm-loading">
            <Loader2 className="mm-spin" />
            Searching for &ldquo;{query}&rdquo;…
          </div>
        )}

        {!loading && searched && results.length === 0 && !error && (
          <div className="mm-empty">
            <div className="mm-empty-icon"><Package /></div>
            <p className="mm-empty-title">No products found</p>
            <p className="mm-empty-sub">We couldn&apos;t find &ldquo;{query}&rdquo; — try a different search.</p>
          </div>
        )}

        {!loading && results.length > 0 && (
          <>
            <div className="mm-results-head">
              <span className="mm-results-count">{results.length} listings found</span>
              <span className="mm-results-note">live prices — PULSE verifies every reading automatically once you start monitoring</span>
            </div>
            <div className="mm-grid">
              {results.map((product, i) => (
                <div
                  key={`${product.name}-${product.retailer}-${i}`}
                  className="mm-card"
                  style={{ animationDelay: `${Math.min(i * 60, 600)}ms` }}
                >
                  <div className="mm-card-img">
                    {product.imageUrl ? (
                      <img src={product.imageUrl} alt={product.name} loading="lazy" />
                    ) : (
                      <img src={RETAILER_FAVICON(retailerDomain(product.retailer))} alt={product.retailer} loading="lazy" className="mm-favicon" />
                    )}
                  </div>
                  <div className="mm-card-body">
                    <div className="mm-card-retailer">{product.retailer}<span className="mm-live-badge">● LIVE</span></div>
                    <h3 className="mm-card-name">{product.name}</h3>
                    {product.specs && product.specs.length > 0 && (
                      <div className="mm-specs">
                        {product.specs.map((s) => (
                          <span key={s} className="mm-spec">{s}</span>
                        ))}
                      </div>
                    )}
                    <div className="mm-card-meta">
                      {product.rating && (
                        <span className="mm-rating">
                          <Star className="mm-star" /> {product.rating}
                          {product.reviews ? ` (${product.reviews.toLocaleString()})` : ''}
                        </span>
                      )}
                      {(() => {
                        const buyUrl = product.productUrl || buildRetailerSearchUrl(product.retailerType, product.name)
                        return (
                          <a href={buyUrl} target="_blank" rel="noopener noreferrer" className="mm-card-link" onClick={(e) => e.stopPropagation()}>
                            Buy <ExternalLink className="mm-link-icon" />
                          </a>
                        )
                      })()}
                    </div>
                    <div className="mm-card-bottom">
                      <span className="mm-price">{formatPrice(product.price, product.currency)}</span>
                      <button
                        className="mm-monitor-btn"
                        onClick={() => handleMonitor(product)}
                        disabled={creating === product.name}
                      >
                        {creating === product.name ? <Loader2 className="mm-spin" /> : 'Monitor ↗'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  )
}

export default function MonitorPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', background: '#000' }} />}>
      <MonitorSearch />
    </Suspense>
  )
}

const CSS = `
.mm-root{
  --mm-red:#ff3b3b;
  position:relative;
  min-height:100vh;
  background:#000;
  color:#fff;
  font-family:var(--font-inter),'Inter',sans-serif;
  overflow-x:hidden;
}
.mm-bg{
  position:fixed;
  inset:0;
  z-index:0;
  pointer-events:none;
}
.mm-bg img{
  width:100%;
  height:100%;
  object-fit:cover;
  object-position:center;
}
.mm-bg-veil{
  position:absolute;
  inset:0;
  background:
    radial-gradient(ellipse 80% 55% at 50% 8%, rgba(255,59,59,0.1), transparent 55%),
    radial-gradient(ellipse 90% 70% at 50% 30%, transparent 0%, rgba(0,0,0,0.55) 75%, #000 100%),
    linear-gradient(to bottom, rgba(0,0,0,0.72), rgba(0,0,0,0.62) 40%, rgba(0,0,0,0.88) 100%);
}
.mm-header{
  position:relative;
  z-index:20;
  display:flex;
  align-items:center;
  justify-content:space-between;
  padding:clamp(18px,2.2vw,30px) clamp(24px,4vw,64px);
}
.mm-word{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:700;
  font-size:clamp(16px,1.3vw,22px);
  letter-spacing:.6px;
  color:#fff;
  text-decoration:none;
}
.mm-home{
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
.mm-home:hover{
  background:rgba(255,59,59,0.12);
  border-color:rgba(255,59,59,0.5);
  color:#fff;
}
.mm-home-icon{width:15px;height:15px;}
.mm-header-right{display:flex;align-items:center;gap:clamp(10px,1vw,16px);}
.mm-monitors-btn{
  display:flex;
  align-items:center;
  gap:8px;
  font-size:clamp(12.5px,0.9vw,15px);
  color:#fff;
  text-decoration:none;
  border:1px solid rgba(255,59,59,0.45);
  border-radius:999px;
  padding:clamp(7px,0.6vw,10px) clamp(14px,1.2vw,20px);
  background:rgba(255,59,59,0.1);
  backdrop-filter:blur(10px);
  transition:background .3s cubic-bezier(.22,1,.36,1), border-color .3s cubic-bezier(.22,1,.36,1);
}
.mm-monitors-btn:hover{background:rgba(255,59,59,0.22);border-color:rgba(255,59,59,0.8);}
.mm-monitors-icon{width:15px;height:15px;}
.mm-main{
  position:relative;
  z-index:10;
  max-width:1240px;
  margin:0 auto;
  padding:clamp(28px,4vh,60px) clamp(20px,4vw,48px) clamp(60px,8vh,110px);
}
.mm-hero{
  display:flex;
  flex-direction:column;
  align-items:center;
  margin-bottom:clamp(24px,3vw,40px);
}
.mm-search{
  position:relative;
  display:flex;
  align-items:center;
  width:min(720px,100%);
  background:rgba(10,10,12,0.66);
  border:1px solid rgba(255,255,255,0.16);
  border-radius:999px;
  padding:clamp(10px,1vw,14px) clamp(12px,1.2vw,16px) clamp(10px,1vw,14px) clamp(16px,1.6vw,22px);
  backdrop-filter:blur(18px);
  -webkit-backdrop-filter:blur(18px);
  box-shadow:0 22px 70px -22px rgba(0,0,0,0.9), inset 0 1px 0 rgba(255,255,255,0.08);
  transition:border-color .35s cubic-bezier(.22,1,.36,1), box-shadow .35s cubic-bezier(.22,1,.36,1);
}
.mm-search:focus-within{
  border-color:rgba(255,59,59,0.55);
  box-shadow:0 22px 80px -20px rgba(0,0,0,0.9), 0 0 0 4px rgba(255,59,59,0.12), inset 0 1px 0 rgba(255,255,255,0.1);
}
.mm-search-icon{width:clamp(17px,1.2vw,20px);height:clamp(17px,1.2vw,20px);color:rgba(255,255,255,0.5);flex:none;}
.mm-search input{
  flex:1;
  min-width:0;
  background:transparent;
  border:none;
  outline:none;
  color:#fff;
  font-family:var(--font-inter),'Inter',sans-serif;
  font-size:clamp(14px,1.1vw,17px);
  padding:0 clamp(12px,1.2vw,18px);
}
.mm-search input::placeholder{color:rgba(255,255,255,0.36);}
.mm-search-go{
  flex:none;
  display:flex;
  align-items:center;
  gap:6px;
  background:var(--mm-red);
  color:#fff;
  border:none;
  border-radius:999px;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-size:clamp(12px,0.85vw,14px);
  font-weight:600;
  letter-spacing:.3px;
  padding:clamp(9px,0.8vw,12px) clamp(16px,1.4vw,24px);
  cursor:pointer;
  box-shadow:0 0 26px rgba(255,59,59,0.35);
  transition:background .3s cubic-bezier(.22,1,.36,1), transform .2s, box-shadow .3s;
}
.mm-search-go:hover{background:#ff1a1a; box-shadow:0 0 34px rgba(255,59,59,0.5); transform:translateY(-1px);}
.mm-search-go:active{transform:translateY(0) scale(.96);}
.mm-search-go:disabled{opacity:.7; cursor:default; transform:none;}
.mm-error{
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
.mm-loading{
  display:flex;
  align-items:center;
  justify-content:center;
  gap:10px;
  padding:clamp(30px,4vh,50px) 0;
  color:rgba(255,255,255,0.6);
  font-size:clamp(13px,0.9vw,15px);
}
.mm-spin{width:17px;height:17px;animation:mm-rotate 0.8s linear infinite;}
@keyframes mm-rotate{to{transform:rotate(360deg);}}
.mm-empty{
  text-align:center;
  padding:clamp(40px,6vh,70px) 0;
  display:flex;
  flex-direction:column;
  align-items:center;
}
.mm-empty-icon{
  width:60px;height:60px;
  border-radius:16px;
  border:1px solid rgba(255,255,255,0.1);
  background:rgba(255,255,255,0.04);
  display:flex;align-items:center;justify-content:center;
  margin-bottom:16px;
  color:rgba(255,255,255,0.35);
}
.mm-empty-icon svg{width:26px;height:26px;}
.mm-empty-title{font-size:17px;font-weight:600;margin:0 0 6px;}
.mm-empty-sub{font-size:13.5px;color:rgba(255,255,255,0.45);margin:0;}
.mm-results-head{
  display:flex;
  align-items:baseline;
  gap:10px;
  margin-bottom:clamp(18px,2vw,26px);
}
.mm-results-count{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:700;
  font-size:clamp(15px,1.2vw,19px);
  color:#fff;
}
.mm-results-note{
  font-size:clamp(12px,0.85vw,14px);
  color:rgba(255,255,255,0.5);
}
.mm-grid{
  display:grid;
  /* min() keeps the single-column case inside narrow viewports (320-340px). */
  grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));
  gap:clamp(14px,1.4vw,20px);
}
.mm-card{
  display:flex;
  flex-direction:column;
  background:rgba(10,10,12,0.62);
  border:1px solid rgba(255,255,255,0.1);
  border-radius:20px;
  overflow:hidden;
  backdrop-filter:blur(16px);
  -webkit-backdrop-filter:blur(16px);
  box-shadow:0 18px 50px -20px rgba(0,0,0,0.7);
  transition:border-color .35s cubic-bezier(.22,1,.36,1), transform .35s cubic-bezier(.22,1,.36,1), box-shadow .35s cubic-bezier(.22,1,.36,1);
  animation:mm-rise .6s cubic-bezier(.22,1,.36,1) both;
}
.mm-card:hover{
  border-color:rgba(255,59,59,0.45);
  transform:translateY(-4px);
  box-shadow:0 26px 60px -20px rgba(0,0,0,0.8), 0 0 40px -12px rgba(255,59,59,0.25);
}
@keyframes mm-rise{
  from{opacity:0; transform:translateY(22px);}
  to{opacity:1; transform:translateY(0);}
}
.mm-card-img{
  position:relative;
  height:170px;
  background:#0a0a0c;
  display:flex;
  align-items:center;
  justify-content:center;
  overflow:hidden;
}
.mm-card-img img{width:100%;height:100%;object-fit:contain;padding:14px;background:#0c0c0e;}
.mm-card-img .mm-favicon{width:44px;height:44px;object-fit:contain;padding:0;background:transparent;}
.mm-card-img::after{
  content:"";
  position:absolute;
  inset:0;
  background:linear-gradient(to top, rgba(10,10,12,0.35), transparent 55%);
  pointer-events:none;
}
.mm-card-body{
  display:flex;
  flex-direction:column;
  flex:1;
  gap:clamp(8px,0.8vw,12px);
  padding:clamp(14px,1.4vw,20px);
}
.mm-card-retailer{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-size:clamp(10px,0.75vw,12px);
  font-weight:600;
  letter-spacing:.14em;
  text-transform:uppercase;
  color:var(--mm-red);
}
.mm-card-name{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-size:clamp(14px,1.05vw,17px);
  font-weight:600;
  line-height:1.35;
  color:#fff;
  margin:0;
  display:-webkit-box;
  -webkit-line-clamp:2;
  -webkit-box-orient:vertical;
  overflow:hidden;
}
.mm-specs{
  display:flex;
  flex-wrap:wrap;
  gap:6px;
}
.mm-spec{
  font-family:var(--font-inter),'Inter',sans-serif;
  font-size:clamp(10.5px,0.75vw,12px);
  color:rgba(255,255,255,0.72);
  background:rgba(255,255,255,0.06);
  border:1px solid rgba(255,255,255,0.12);
  border-radius:999px;
  padding:3px 10px;
}
.mm-card-meta{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
}
.mm-rating{
  display:inline-flex;
  align-items:center;
  gap:5px;
  font-size:clamp(11.5px,0.82vw,13px);
  color:rgba(255,255,255,0.7);
}
.mm-star{width:13px;height:13px;fill:#fbbf24;color:#fbbf24;}
.mm-card-link{
  display:inline-flex;
  align-items:center;
  gap:4px;
  font-size:clamp(11px,0.8vw,12.5px);
  color:rgba(255,255,255,0.55);
  text-decoration:none;
  transition:color .25s;
}
.mm-card-link:hover{color:#fff;}
.mm-link-icon{width:12px;height:12px;}
.mm-card-bottom{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:12px;
  margin-top:auto;
  padding-top:clamp(10px,1vw,14px);
  border-top:1px solid rgba(255,255,255,0.08);
}
.mm-price{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:700;
  font-size:clamp(17px,1.3vw,21px);
  color:#fff;
}
.mm-live-badge{
  display:inline-flex;align-items:center;gap:4px;
  margin-left:8px;
  font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;
  font-size:9px;font-weight:700;letter-spacing:1.2px;
  color:#7dd3a8;
  border:1px solid rgba(125,211,168,0.4);
  background:rgba(125,211,168,0.08);
  border-radius:999px;padding:2px 8px;
  vertical-align:middle;
}
.mm-monitor-btn{
  display:inline-flex;
  align-items:center;
  gap:6px;
  background:var(--mm-red);
  color:#fff;
  border:none;
  border-radius:999px;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-size:clamp(12px,0.85vw,13.5px);
  font-weight:600;
  letter-spacing:.3px;
  padding:clamp(8px,0.7vw,10px) clamp(15px,1.2vw,20px);
  cursor:pointer;
  box-shadow:0 0 20px rgba(255,59,59,0.3);
  transition:background .3s cubic-bezier(.22,1,.36,1), transform .2s, box-shadow .3s;
}
.mm-monitor-btn:hover{background:#ff1a1a; box-shadow:0 0 28px rgba(255,59,59,0.5); transform:translateY(-1px);}
.mm-monitor-btn:active{transform:translateY(0) scale(.96);}
.mm-monitor-btn:disabled{opacity:.7; cursor:default; transform:none;}
`