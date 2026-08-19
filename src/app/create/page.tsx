'use client'

import { Suspense, useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Select } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { VariantSelector } from '@/components/pulse/variant-selector'
import { SourceSelector } from '@/components/pulse/source-selector'
import { Activity, ArrowLeft, ArrowRight, Loader2, Package, CheckCircle2, History } from 'lucide-react'
import { cn } from '@/lib/utils'

const COUNTRIES = [
  { code: 'IN', name: 'India' },
  { code: 'US', name: 'United States' },
  { code: 'AE', name: 'UAE' },
  { code: 'GB', name: 'United Kingdom' },
]

const SOURCE_OPTIONS = [
  { type: 'AMAZON', name: 'Amazon', description: 'Amazon marketplace', countries: ['IN', 'US', 'AE', 'GB'] },
  { type: 'FLIPKART', name: 'Flipkart', description: 'Flipkart marketplace', countries: ['IN'] },
]

function CreateForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const preselectedId = searchParams.get('productId')

  const [step, setStep] = useState<'product' | 'variant' | 'source' | 'review'>(preselectedId ? 'variant' : 'product')
  const [product, setProduct] = useState<any>(null)
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null)
  const [country, setCountry] = useState('IN')
  const [selectedSources, setSelectedSources] = useState<{ sourceType: string; sourceName: string; targetUrl: string; country: string }[]>([])
  const [loading, setLoading] = useState(!!preselectedId)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<any[]>([])

  useEffect(() => {
    if (preselectedId) {
      fetch(`/api/products?q=${preselectedId}`).then(r => r.json()).then(data => {
        if (data.length > 0) { setProduct(data[0]); setStep('variant') }
      }).finally(() => setLoading(false))
    }
  }, [preselectedId])

  useEffect(() => {
    if (!searchQuery.trim()) { setSearchResults([]); return }
    const t = setTimeout(() => {
      fetch(`/api/products?q=${encodeURIComponent(searchQuery)}`).then(r => r.json()).then(setSearchResults)
    }, 300)
    return () => clearTimeout(t)
  }, [searchQuery])

  const handleSourceToggle = (source: any, c: string) => {
    setSelectedSources(prev => {
      const exists = prev.some(s => s.sourceType === source.type)
      if (exists) return prev.filter(s => s.sourceType !== source.type)
      return [...prev, { sourceType: source.type, sourceName: source.name, targetUrl: source.type === 'AMAZON' ? 'https://www.amazon.in' : 'https://www.flipkart.com', country: c }]
    })
  }

  const handleCreate = async () => {
    if (!product || selectedSources.length === 0) return
    setCreating(true); setError(null)
    try {
      const res = await fetch('/api/monitors', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: product.id, variantId: selectedVariantId, country, sources: selectedSources }),
      })
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || 'Failed') }
      const monitor = await res.json()
      router.push(`/monitor/${monitor.id}`)
    } catch (e) { setError(e instanceof Error ? e.message : 'Failed') }
    finally { setCreating(false) }
  }

  const steps = ['product', 'variant', 'source', 'review'] as const
  const stepIndex = steps.indexOf(step)

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-border bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-3xl mx-auto px-6 h-16 flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => step === 'product' ? router.push('/') : setStep(steps[stepIndex - 1])}>
            <ArrowLeft className="w-4 h-4 mr-1" />Back
          </Button>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-pulse-600 flex items-center justify-center"><Activity className="w-4 h-4 text-white" /></div>
            <span className="text-lg font-semibold tracking-tight">PULSE</span>
          </div>
          <Link href="/monitors" className="ml-auto flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors">
            <History className="w-4 h-4" />
            <span>Monitors</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 px-6 py-8">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-3 mb-8">
            {steps.map((s, i) => (
              <div key={s} className="flex items-center gap-2">
                <div className={cn('w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium', step === s ? 'bg-pulse-500 text-slate-950' : i < stepIndex ? 'bg-pulse-500/15 text-pulse-300' : 'bg-muted text-muted-foreground')}>
                  {i < stepIndex ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
                </div>
                {i < 3 && <div className="w-12 h-px bg-border" />}
              </div>
            ))}
          </div>

          {step === 'product' && (
            <div>
              <h2 className="text-2xl font-bold mb-2">Select a product</h2>
              <p className="text-muted-foreground mb-6">Choose the product you want to monitor.</p>
              <div className="relative mb-6">
                <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search products..." className="w-full h-14 px-4 text-lg rounded-xl border-2 focus:border-pulse-500 bg-card/70 outline-none" />
              </div>
              {searchResults.length > 0 && (
                <div className="space-y-2">
                  {searchResults.map((p: any) => (
                    <button key={p.id} onClick={() => { setProduct(p); setStep('variant'); setSearchResults([]); setSearchQuery('') }}
                      className="w-full flex items-center gap-4 p-4 rounded-xl border-2 text-left hover:border-pulse-500/40 hover:bg-pulse-500/5 transition-all">
                      <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0"><Package className="w-5 h-5 text-muted-foreground" /></div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{p.name}</div>
                        <div className="text-sm text-muted-foreground">{p.brand} {p.model && `Â· ${p.model}`} Â· {p.variantCount} variants</div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              )}
              {!searchQuery && searchResults.length === 0 && (
                <div className="text-center py-12">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-pulse-500/20 to-violet-500/20 border border-pulse-500/25 flex items-center justify-center mx-auto mb-4"><Activity className="w-8 h-8 text-pulse-400" /></div>
                  <h3 className="text-lg font-medium mb-2">What do you want to monitor?</h3>
                  <p className="text-muted-foreground text-sm mb-6">Search for a product to start tracking its price.</p>
                </div>
              )}
            </div>
          )}

          {step === 'variant' && product && (
            <div>
              <h2 className="text-2xl font-bold mb-2">Select variant</h2>
              <p className="text-muted-foreground mb-6">Choose the specific variant of {product.name}.</p>
              <Card className="mb-6"><CardContent className="p-6"><div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl bg-muted flex items-center justify-center overflow-hidden">{product.image_url ? <img src={product.image_url} alt="" className="w-full h-full object-cover" /> : <Package className="w-8 h-8 text-muted-foreground" />}</div>
                <div><div className="font-semibold text-lg">{product.name}</div><div className="text-sm text-muted-foreground">{product.brand} {product.model && `Â· ${product.model}`}</div></div>
              </div></CardContent></Card>
              <VariantSelector variants={product.variants || []} selectedVariantId={selectedVariantId} onSelect={setSelectedVariantId} />
              <div className="mt-6 flex justify-between">
                <Button variant="outline" onClick={() => setStep('product')}><ArrowLeft className="w-4 h-4 mr-1" />Back</Button>
                <Button onClick={() => setStep('source')}>Next<ArrowRight className="w-4 h-4 ml-1" /></Button>
              </div>
            </div>
          )}

          {step === 'source' && (
            <div>
              <h2 className="text-2xl font-bold mb-2">Select sources</h2>
              <p className="text-muted-foreground mb-6">Choose which sources to monitor.</p>
              <div className="mb-6"><label className="text-sm font-medium mb-2 block">Country</label>
                <Select value={country} onChange={e => setCountry(e.target.value)}>{COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</Select>
              </div>
              <SourceSelector sources={SOURCE_OPTIONS} selectedSources={selectedSources} onToggle={handleSourceToggle} country={country} />
              <div className="mt-6 flex justify-between">
                <Button variant="outline" onClick={() => setStep('variant')}><ArrowLeft className="w-4 h-4 mr-1" />Back</Button>
                <Button onClick={() => setStep('review')} disabled={selectedSources.length === 0}>Review<ArrowRight className="w-4 h-4 ml-1" /></Button>
              </div>
            </div>
          )}

          {step === 'review' && product && (
            <div>
              <h2 className="text-2xl font-bold mb-2">Review & create</h2>
              <p className="text-muted-foreground mb-6">Verify your monitor configuration.</p>
              <Card className="mb-6"><CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">Product</span><span className="font-medium">{product.name}</span></div>
                <Separator />
                <div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">Variant</span><span className="font-medium">{selectedVariantId ? [product.variants?.find((v: any) => v.id === selectedVariantId)?.storage, product.variants?.find((v: any) => v.id === selectedVariantId)?.color].filter(Boolean).join(' / ') || 'Any' : 'Any'}</span></div>
                <Separator />
                <div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">Country</span><span className="font-medium">{COUNTRIES.find(c => c.code === country)?.name}</span></div>
                <Separator />
                <div><span className="text-sm text-muted-foreground">Sources</span><div className="mt-2 space-y-2">{selectedSources.map(s => (<div key={s.sourceType} className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500" /><span className="font-medium">{s.sourceName}</span></div>))}</div></div>
              </CardContent></Card>
              {error && <div className="mb-6 p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm">{error}</div>}
              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep('source')}><ArrowLeft className="w-4 h-4 mr-1" />Back</Button>
                <Button onClick={handleCreate} disabled={creating} size="lg" className="bg-pulse-600 hover:bg-pulse-700">
                  {creating ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creating...</> : <>Start Monitoring<ArrowRight className="w-4 h-4 ml-1" /></>}
                </Button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default function CreateMonitorPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-pulse-400" /></div>}>
      <CreateForm />
    </Suspense>
  )
}