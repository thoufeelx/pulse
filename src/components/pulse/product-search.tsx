'use client'

import { useState, useCallback, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Search, Plus, Loader2, Package, ExternalLink, CheckCircle2, Sparkles, Star, Clock, Link2 } from 'lucide-react'
import { formatPrice } from '@/lib/utils'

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
}

interface MonitorResponse {
  monitor: { id: string }
}

interface Step {
  label: string
  state: 'done' | 'active' | 'pending' | 'error'
}

const RETAILER_FAVICON = (domain: string) => `https://www.google.com/s2/favicons?domain=${domain}&sz=64`

function retailerDomain(retailer: string): string {
  const map: Record<string, string> = { Amazon: 'amazon.in', Flipkart: 'flipkart.com', Croma: 'croma.com', Samsung: 'samsung.com' }
  return map[retailer] || 'google.com'
}

export function ProductSearch() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState<string | null>(null)
  const [monitorId, setMonitorId] = useState<string | null>(null)
  const [monitorName, setMonitorName] = useState<string | null>(null)
  const [selectedRetailer, setSelectedRetailer] = useState<string | null>(null)
  const [steps, setSteps] = useState<Step[]>([])
  const [livePrice, setLivePrice] = useState<number | null>(null)
  const [enriched, setEnriched] = useState<{ imageUrl?: string; description?: string; productUrl?: string; retailer?: string; price?: number; currency?: string } | null>(null)
  const [pollFailed, setPollFailed] = useState(false)
  const router = useRouter()

  const handleSearch = useCallback(async () => {
    const q = query.trim()
    if (!q) { setResults([]); setSearched(false); return }
    setLoading(true)
    setError(null)
    setSearched(false)
    try {
      const res = await fetch(`/api/products?q=${encodeURIComponent(q)}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Search failed')
      setResults(data)
    } catch (e) { setError(e instanceof Error ? e.message : 'Search failed'); setResults([]) }
    finally { setLoading(true); setSearched(true); setLoading(false) }
  }, [query])

  const startPolling = useCallback(async (id: string, name: string) => {
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 3000))
      try {
        const res = await fetch(`/api/monitors/${id}`)
        const data = await res.json()
        if (!res.ok) continue
        const obs = data.observations || []
        const latest = obs[0]
        if (latest?.price) {
          setLivePrice(Number(latest.price))
          setSteps(prev => prev.map(s =>
            s.label.startsWith('Capturing') || s.label.startsWith('Scraping') || s.label.startsWith('Details')
              ? { ...s, state: 'done' } : s
          ))
          setEnriched({
            imageUrl: latest.image_url || undefined,
            description: data.products?.[0]?.description || undefined,
            productUrl: latest.product_url,
            retailer: latest.source,
            price: Number(latest.price),
            currency: latest.currency,
          })
          setSteps(prev => prev.map(s =>
            s.label.startsWith('Daily monitoring') ? { ...s, state: 'done' } : s
          ))
          return
        }
        if (data.products?.[0]?.image_url && !enriched) {
          setEnriched({ imageUrl: data.products[0].image_url })
        }
      } catch { /* keep polling */ }
    }
    setPollFailed(true)
  }, [enriched])

  const handleMonitor = async (result: SearchResult) => {
    setCreating(result.name)
    setError(null)
    setMonitorId(null)
    setMonitorName(result.name)
    setSelectedRetailer(result.retailer)
    setLivePrice(null)
    setEnriched(null)
    setPollFailed(false)
    setSteps([
      { label: `Found on ${result.retailer}`, state: 'done' },
      { label: 'Linking product page', state: result.productUrl ? 'done' : 'active' },
      { label: 'Scraping product details', state: 'active' },
      { label: 'Capturing first price', state: 'pending' },
      { label: 'Daily monitoring scheduled', state: 'pending' },
    ])
    try {
      const res = await fetch('/api/monitors', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product: { name: result.name, brand: result.name.split(' ')[0], imageUrl: result.imageUrl },
          source: {
            retailer: result.retailer,
            retailerType: result.retailerType,
            productUrl: result.productUrl || undefined,
            price: result.price,
            imageUrl: result.imageUrl,
          },
          frequencyMinutes: 1440,
          country: 'IN',
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to start monitoring')
      setMonitorId(data.monitor.id)
      setSteps(prev => prev.map(s =>
        s.label.startsWith('Linking') ? { ...s, state: 'done' } : s
      ))
      startPolling(data.monitor.id, result.name)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start monitoring')
      setSteps(prev => prev.map(s => ({ ...s, state: 'pending' })))
      setCreating(null)
    }
  }

  useEffect(() => {
    if (creating && monitorId) setCreating(null)
  }, [monitorId, creating])

  const resetFlow = () => {
    setMonitorId(null); setMonitorName(null); setSelectedRetailer(null); setLivePrice(null)
    setEnriched(null); setPollFailed(false); setCreating(null); setSteps([])
  }

  return (
    <div className="w-full max-w-3xl mx-auto">
      <div className="relative mb-6">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <Input
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleSearch() }}
          placeholder="Search any product... e.g. Samsung S25 Ultra, iPhone, headphones"
          className="h-14 pl-12 pr-28 text-lg rounded-xl bg-card/70 backdrop-blur border-border focus-visible:ring-pulse-500/40"
        />
        <Button onClick={handleSearch} disabled={loading || !!monitorId} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-pulse-500 hover:bg-pulse-400 text-slate-950 shadow-lg shadow-pulse-500/20" size="sm">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          {!loading && <span className="ml-1">Search</span>}
        </Button>
      </div>

      {error && <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">{error}</div>}

      {monitorId && (
        <div className="rounded-2xl border border-pulse-500/25 bg-card/80 backdrop-blur p-6 mb-6 shadow-xl shadow-pulse-500/5 animate-fade-in">
          <div className="flex items-start gap-3 mb-5">
            <div className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0"><Sparkles className="w-5 h-5 text-violet-300" /></div>
            <div>
              <h3 className="font-semibold text-lg leading-tight">Starting monitoring</h3>
              <p className="text-sm text-muted-foreground mt-0.5">{monitorName}</p>
              {selectedRetailer && <Badge variant="outline" className="mt-1.5 text-xs border-pulse-500/30 text-pulse-300">{selectedRetailer}</Badge>}
            </div>
          </div>

          <div className="space-y-2.5">
            {steps.map((step, i) => (
              <div key={i} className="flex items-center gap-3">
                {step.state === 'done' && <CheckCircle2 className="w-5 h-5 text-pulse-400 shrink-0" />}
                {step.state === 'active' && <Loader2 className="w-5 h-5 text-pulse-400 animate-spin shrink-0" />}
                {step.state === 'pending' && <div className="w-5 h-5 rounded-full border-2 border-muted-foreground/30 shrink-0" />}
                {step.state === 'error' && <div className="w-5 h-5 rounded-full bg-red-500 shrink-0" />}
                <span className={step.state === 'pending' ? 'text-muted-foreground' : step.state === 'active' ? 'font-medium' : ''}>{step.label}</span>
                {step.label.startsWith('Daily monitoring') && step.state === 'done' && <Clock className="w-4 h-4 text-pulse-400/60 ml-auto" />}
              </div>
            ))}
          </div>

          {pollFailed && !livePrice && (
            <p className="mt-4 text-sm text-amber-400/90">Details are taking longer than expected — monitoring continues in the background.</p>
          )}

          {livePrice && (
            <div className="mt-6 rounded-xl bg-gradient-to-r from-pulse-500/10 to-violet-500/10 border border-pulse-500/25 p-4">
              <div className="text-sm text-muted-foreground mb-1">First price captured</div>
              <div className="flex items-end justify-between flex-wrap gap-3">
                <div>
                  <div className="text-3xl font-bold text-pulse-300">{formatPrice(livePrice, 'INR')}</div>
                  <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Verified from {enriched?.retailer || selectedRetailer}</div>
                </div>
                <Button onClick={() => router.push(`/monitor/${monitorId}`)} className="bg-pulse-500 hover:bg-pulse-400 text-slate-950 shadow-lg shadow-pulse-500/20">
                  View monitor <ExternalLink className="w-4 h-4 ml-1.5" />
                </Button>
              </div>
            </div>
          )}

          {livePrice && (
            <div className="mt-4 flex items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5"><Clock className="w-4 h-4" /> Checks automatically every 24 hours</span>
              <button onClick={resetFlow} className="text-pulse-400 hover:text-pulse-300 hover:underline">+ Monitor another product</button>
            </div>
          )}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin mr-2 text-pulse-400" />Searching Google for &ldquo;{query}&rdquo;...
        </div>
      )}

      {!loading && !monitorId && searched && results.length === 0 && !error && (
        <div className="text-center py-8">
          <p className="text-muted-foreground mb-4">No products found for &ldquo;{query}&rdquo;. Try a different search.</p>
        </div>
      )}

      {!loading && !monitorId && results.length > 0 && (
        <>
          <p className="text-sm text-muted-foreground mb-3 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-violet-400" /> We found these for &ldquo;{query}&rdquo; — pick one to start tracking
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
            {results.map((product, i) => (
              <div key={`${product.name}-${product.retailer}-${i}`}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-border bg-card/80 hover:border-pulse-500/40 hover:bg-card hover:shadow-lg hover:shadow-pulse-500/5 transition-all duration-200 animate-fade-in"
                style={{ animationDelay: `${Math.min(i * 40, 400)}ms` }}>
                <div className="w-14 h-14 rounded-lg bg-muted flex items-center justify-center shrink-0 overflow-hidden border border-border">
                  {product.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={RETAILER_FAVICON(retailerDomain(product.retailer))} alt={product.retailer} className="w-7 h-7" loading="lazy" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm leading-snug line-clamp-2">{product.name}</div>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    <Badge variant="secondary" className="text-[10px] h-4.5 px-1.5">{product.retailer}</Badge>
                    {product.rating && (
                      <span className="text-[11px] text-muted-foreground flex items-center gap-0.5">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />{product.rating}
                        {product.reviews ? ` (${product.reviews.toLocaleString()})` : ''}
                      </span>
                    )}
                  </div>
                  <div className="font-bold text-pulse-300 mt-1">{formatPrice(product.price, product.currency)}</div>
                </div>
                <Button
                  size="sm"
                  onClick={() => handleMonitor(product)}
                  disabled={creating === product.name}
                  className="bg-pulse-500 hover:bg-pulse-400 text-slate-950 shrink-0 shadow-lg shadow-pulse-500/20"
                >
                  {creating === product.name ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Plus className="w-4 h-4 mr-1" />Monitor</>}
                </Button>
              </div>
            ))}
          </div>
        </>
      )}

      {!query.trim() && !loading && !monitorId && (
        <div className="text-center py-12">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-pulse-500/20 to-violet-500/20 border border-pulse-500/25 flex items-center justify-center mx-auto mb-4"><Package className="w-8 h-8 text-pulse-400" /></div>
          <h3 className="text-lg font-medium mb-2">What do you want to monitor?</h3>
          <p className="text-muted-foreground text-sm mb-6">We search Google to find it across Amazon, Flipkart, Croma and more — then track the price every day.</p>
          <div className="flex flex-wrap gap-2 justify-center">
            {['Samsung Galaxy S25 Ultra', 'iPhone 17 Pro', 'Sony WH-1000XM6', 'AirPods Pro', 'PS5 Slim', 'MacBook Air'].map(s => (
              <button key={s} onClick={() => { setQuery(s); setTimeout(handleSearch, 50) }} className="px-3 py-1.5 rounded-full border border-border text-sm text-muted-foreground hover:border-pulse-500/40 hover:text-pulse-300 hover:bg-pulse-500/5 transition-colors">{s}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}