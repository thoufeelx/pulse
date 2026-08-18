'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Search, Plus, ArrowRight, Smartphone, Headphones, Package } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ProductResult {
  id: string
  name: string
  brand?: string | null
  model?: string | null
  image_url?: string | null
  variantCount: number
}

export function ProductSearch() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ProductResult[]>([])
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleSearch = useCallback(async () => {
    if (!query.trim()) { setResults([]); return }
    setLoading(true)
    try {
      const res = await fetch(`/api/products?q=${encodeURIComponent(query)}`)
      setResults(await res.json())
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }, [query])

  useEffect(() => {
    const t = setTimeout(() => { if (query.trim()) handleSearch(); else setResults([]) }, 300)
    return () => clearTimeout(t)
  }, [query, handleSearch])

  const getIcon = (brand: string | null | undefined) => {
    if (brand?.toLowerCase() === 'sony') return <Headphones className="w-5 h-5 text-muted-foreground" />
    return <Smartphone className="w-5 h-5 text-muted-foreground" />
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="relative mb-6">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search for a product..." className="h-14 pl-12 pr-24 text-lg rounded-xl border-2 focus:border-pulse-500" />
        <Button onClick={() => router.push('/create')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg" size="sm">
          <Plus className="w-4 h-4 mr-1" />New
        </Button>
      </div>

      {loading && <div className="flex items-center justify-center py-8 text-muted-foreground"><div className="animate-spin w-5 h-5 border-2 border-pulse-500 border-t-transparent rounded-full mr-2" />Searching...</div>}

      {!loading && query.trim() && results.length === 0 && (
        <div className="text-center py-8">
          <p className="text-muted-foreground mb-4">No products found for &ldquo;{query}&rdquo;</p>
          <Button variant="outline" onClick={() => router.push('/create')}><Plus className="w-4 h-4 mr-2" />Add a new monitor</Button>
        </div>
      )}

      {!loading && results.length > 0 && (
        <div className="space-y-2">
          {results.map(product => (
            <button key={product.id} onClick={() => router.push(`/create?productId=${product.id}`)}
              className="w-full flex items-center gap-4 p-4 rounded-xl border-2 text-left hover:border-pulse-300 hover:bg-pulse-50/50 transition-all duration-200">
              <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">{getIcon(product.brand)}</div>
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{product.name}</div>
                <div className="text-sm text-muted-foreground">{product.brand} {product.model && `· ${product.model}`} · {product.variantCount} variants</div>
              </div>
              <Badge variant="secondary">{product.variantCount} variants</Badge>
              <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0" />
            </button>
          ))}
        </div>
      )}

      {!query.trim() && !loading && (
        <div className="text-center py-12">
          <div className="w-16 h-16 rounded-2xl bg-pulse-100 flex items-center justify-center mx-auto mb-4"><Package className="w-8 h-8 text-pulse-600" /></div>
          <h3 className="text-lg font-medium mb-2">What do you want to monitor?</h3>
          <p className="text-muted-foreground text-sm mb-6">Search for a product to start tracking its price across multiple sources.</p>
          <div className="flex flex-wrap gap-2 justify-center">
            {['Samsung Galaxy S25 Ultra', 'iPhone 17 Pro', 'Sony WH-1000XM6'].map(s => (
              <button key={s} onClick={() => setQuery(s)} className="px-3 py-1.5 rounded-full border text-sm text-muted-foreground hover:bg-muted transition-colors">{s}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}