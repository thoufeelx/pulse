'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Search, Plus, ArrowRight, Loader2, Package, ExternalLink } from 'lucide-react'
import { formatPrice } from '@/lib/utils'

interface ProductResult {
  name: string
  brand?: string
  price: number
  currency: string
  imageUrl?: string
  productUrl: string
  source: 'AMAZON' | 'FLIPKART'
}

export function ProductSearch() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ProductResult[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [creating, setCreating] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const handleSearch = useCallback(async () => {
    const q = query.trim()
    if (!q) { setResults([]); setSearched(false); return }
    setLoading(true)
    setError(null)
    setSearched(false)
    try {
      const res = await fetch(`/api/products?q=${encodeURIComponent(q)}&source=AMAZON`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Search failed')
      setResults(data)
    } catch (e) { setError(e instanceof Error ? e.message : 'Search failed'); setResults([]) }
    finally { setLoading(false); setSearched(true) }
  }, [query])

  const handleSelect = async (product: ProductResult) => {
    setCreating(product.name)
    setError(null)
    try {
      const res = await fetch('/api/monitors', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product: {
            name: product.name,
            brand: product.brand,
            imageUrl: product.imageUrl,
          },
          country: 'IN',
          sources: [
            { sourceType: 'AMAZON', sourceName: 'Amazon', targetUrl: `https://www.amazon.in/s?k=${encodeURIComponent(product.name)}`, country: 'IN' },
            { sourceType: 'FLIPKART', sourceName: 'Flipkart', targetUrl: `https://www.flipkart.com/search?q=${encodeURIComponent(product.name)}`, country: 'IN' },
          ],
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to create monitor')
      router.push(`/monitor/${data.id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create monitor')
    } finally { setCreating(null) }
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="relative mb-6">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <Input
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleSearch() }}
          placeholder="Search for any product... e.g. iPhone 17, Samsung, headphones"
          className="h-14 pl-12 pr-24 text-lg rounded-xl border-2 focus:border-pulse-500"
        />
        <Button onClick={handleSearch} disabled={loading} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg" size="sm">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          {!loading && <span className="ml-1">Search</span>}
        </Button>
      </div>

      {error && <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>}

      {loading && (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin mr-2 text-pulse-500" />Searching Amazon for &ldquo;{query}&rdquo;...
        </div>
      )}

      {!loading && searched && results.length === 0 && !error && (
        <div className="text-center py-8">
          <p className="text-muted-foreground mb-4">No products found for &ldquo;{query}&rdquo;. Try a different search.</p>
        </div>
      )}

      {!loading && results.length > 0 && (
        <>
          <p className="text-sm text-muted-foreground mb-3">{results.length} products found — select one to start monitoring</p>
          <div className="space-y-3">
            {results.map((product, i) => (
              <div key={`${product.productUrl}-${i}`}
                className="w-full flex items-center gap-4 p-4 rounded-xl border-2 bg-white hover:border-pulse-300 hover:shadow-md transition-all duration-200">
                <div className="w-16 h-16 rounded-lg bg-muted flex items-center justify-center shrink-0 overflow-hidden">
                  {product.imageUrl ? (
                    <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
                  ) : <Package className="w-6 h-6 text-muted-foreground" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{product.name}</div>
                  <div className="text-sm text-muted-foreground flex items-center gap-2">
                    <span>{product.brand}</span>
                    <Badge variant="outline" className="text-xs h-5">{product.source}</Badge>
                  </div>
                  <div className="font-bold text-pulse-700 mt-1">{formatPrice(product.price, product.currency)}</div>
                </div>
                <Button
                  size="sm"
                  onClick={() => handleSelect(product)}
                  disabled={creating === product.name}
                  className="bg-pulse-600 hover:bg-pulse-700 shrink-0"
                >
                  {creating === product.name ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Plus className="w-4 h-4 mr-1" />Monitor</>}
                </Button>
              </div>
            ))}
          </div>
        </>
      )}

      {!query.trim() && !loading && (
        <div className="text-center py-12">
          <div className="w-16 h-16 rounded-2xl bg-pulse-100 flex items-center justify-center mx-auto mb-4"><Package className="w-8 h-8 text-pulse-600" /></div>
          <h3 className="text-lg font-medium mb-2">What do you want to monitor?</h3>
          <p className="text-muted-foreground text-sm mb-6">Search any product — we&apos;ll find it live on Amazon and Flipkart and track its price.</p>
          <div className="flex flex-wrap gap-2 justify-center">
            {['iPhone 17 Pro', 'Samsung Galaxy S25', 'Sony WH-1000XM6', 'MacBook Air', 'PS5', 'AirPods Pro'].map(s => (
              <button key={s} onClick={() => { setQuery(s); setTimeout(handleSearch, 50) }} className="px-3 py-1.5 rounded-full border text-sm text-muted-foreground hover:bg-muted transition-colors">{s}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}