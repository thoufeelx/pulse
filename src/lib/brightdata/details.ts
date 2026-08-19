import { scrapeHtml } from '@/lib/brightdata/unlocker'

export interface ProductDetails {
  name: string
  brand?: string
  imageUrl?: string
  description?: string
  price?: number
  currency?: string
  availability?: string
  url: string
}

function parseJsonLd(html: string): Record<string, unknown> | null {
  const blocks = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g) || []
  for (const block of blocks) {
    const raw = block.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, '')
    try {
      const parsed = JSON.parse(raw)
      const items = Array.isArray(parsed) ? parsed : [parsed]
      for (const item of items) {
        if (item && typeof item === 'object' && item['@type'] === 'Product') return item as Record<string, unknown>
      }
    } catch { /* skip malformed JSON-LD */ }
  }
  return null
}

function getString(obj: Record<string, unknown>, ...fields: string[]): string | undefined {
  for (const field of fields) {
    const value = obj[field]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return undefined
}

function getImage(obj: Record<string, unknown>): string | undefined {
  const value = obj.image
  if (typeof value === 'string' && value.startsWith('http')) return value
  if (Array.isArray(value)) {
    const first = value.find((v) => typeof v === 'string' && (v as string).startsWith('http'))
    if (first) return first as string
  }
  return undefined
}

function stripHtml(s: string): string {
  return s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

export async function scrapeProductDetails(url: string): Promise<ProductDetails> {
  const details: ProductDetails = { name: '', url }

  let html = ''
  try {
    html = await scrapeHtml(url, '--country in')
  } catch (error) {
    console.error(`[DETAILS] Unlocker failed for ${url}:`, error instanceof Error ? error.message : error)
    throw error
  }

  const jsonLd = parseJsonLd(html)
  if (jsonLd) {
    const offers = jsonLd.offers
    details.name = getString(jsonLd, 'name') || ''
    details.brand = getString(jsonLd as Record<string, unknown>, 'brand')?.replace(/^"|"$/g, '')
    if (details.brand === undefined) {
      const brandObj = jsonLd.brand as Record<string, unknown> | undefined
      details.brand = getString(brandObj || {}, 'name')
    }
    details.imageUrl = getImage(jsonLd)
    details.description = stripHtml(getString(jsonLd, 'description') || '')
    if (offers && typeof offers === 'object') {
      const offer = Array.isArray(offers) ? offers[0] : offers
      const o = offer as Record<string, unknown>
      const priceRaw = getString(o, 'price', 'lowPrice')
      if (priceRaw) details.price = parseFloat(priceRaw.replace(/[^\d.]/g, ''))
      details.currency = getString(o, 'priceCurrency') || getString(o, 'currency')
      details.availability = getString(o, 'availability')
    }
  }

  if (!details.name) {
    const ogTitle = html.match(/<meta[^>]*property="og:title"[^>]*content="([^"]+)"/)
    if (ogTitle) details.name = ogTitle[1].replace(/\s*\|\s*.*$/, '').trim()
  }
  if (!details.imageUrl) {
    const ogImage = html.match(/<meta[^>]*property="og:image"[^>]*content="([^"]+)"/)
    if (ogImage) details.imageUrl = ogImage[1]
  }
  if (!details.description) {
    const ogDesc = html.match(/<meta[^>]*property="og:description"[^>]*content="([^"]+)"/)
    if (ogDesc) details.description = ogDesc[1]
  }
  if (!details.price) {
    const priceMeta = html.match(/<meta[^>]*(?:itemprop="price"|property="product:price:amount")[^>]*content="([^"]+)"/)
    if (priceMeta) details.price = parseFloat(priceMeta[1].replace(/[^\d.]/g, ''))
  }
  if (!details.currency) {
    const curMeta = html.match(/<meta[^>]*(?:itemprop="priceCurrency"|property="product:price:currency")[^>]*content="([^"]+)"/)
    if (curMeta) details.currency = curMeta[1]
  }

  return details
}