import type { ProductObservation, SourceType } from '@/types'

export interface SourceAdapter {
  readonly sourceType: SourceType
  readonly sourceName: string
  buildTargetUrl(product: { name: string; variant?: string; color?: string; sku?: string }, country: string): string
  buildScraperDescription(product: { name: string; variant?: string; color?: string; sku?: string }, country: string): string
  normalizeObservation(rawData: unknown, source: string, targetUrl: string): ProductObservation
}

function extractPrice(data: unknown): number {
  if (typeof data !== 'object' || data === null) return 0
  const obj = data as Record<string, unknown>
  const priceVal = obj.price
  if (typeof priceVal === 'object' && priceVal !== null) {
    const nested = priceVal as Record<string, unknown>
    if (typeof nested.value === 'number') return nested.value
    if (typeof nested.value === 'string') {
      const parsed = parseFloat(nested.value.replace(/[^0-9.]/g, ''))
      if (!isNaN(parsed) && parsed > 0) return parsed
    }
  }
  const priceFields = ['price', 'current_price', 'offer_price', 'sale_price', 'amount', 'value']
  for (const field of priceFields) {
    if (typeof obj[field] === 'number' && obj[field] > 0) return obj[field]
    if (typeof obj[field] === 'string') {
      const parsed = parseFloat(obj[field].replace(/[^0-9.]/g, ''))
      if (!isNaN(parsed) && parsed > 0) return parsed
    }
  }
  return 0
}

function extractCurrency(data: unknown): string {
  if (typeof data !== 'object' || data === null) return 'INR'
  const obj = data as Record<string, unknown>
  const priceVal = obj.price
  if (typeof priceVal === 'object' && priceVal !== null) {
    const nested = priceVal as Record<string, unknown>
    if (typeof nested.currency === 'string' && nested.currency.length === 3) return nested.currency
  }
  return 'INR'
}

function extractAvailability(data: unknown): 'in_stock' | 'out_of_stock' | 'unknown' {
  if (typeof data !== 'object' || data === null) return 'unknown'
  const obj = data as Record<string, unknown>
  const fields = ['availability', 'stock_status', 'in_stock', 'status']
  for (const field of fields) {
    const value = obj[field]
    if (typeof value === 'string') {
      const lower = value.toLowerCase()
      if (lower.includes('in stock') || lower.includes('available') || lower === 'in_stock' || lower === 'true') return 'in_stock'
      if (lower.includes('out of stock') || lower.includes('unavailable') || lower === 'out_of_stock' || lower === 'false') return 'out_of_stock'
    }
    if (typeof value === 'boolean') return value ? 'in_stock' : 'out_of_stock'
  }
  return 'unknown'
}

function extractString(data: unknown, fields: string[]): string | undefined {
  if (typeof data !== 'object' || data === null) return undefined
  const obj = data as Record<string, unknown>
  for (const field of fields) {
    if (typeof obj[field] === 'string' && obj[field].trim()) return obj[field].trim()
  }
  return undefined
}

export class AmazonAdapter implements SourceAdapter {
  readonly sourceType = 'AMAZON' as const
  readonly sourceName = 'Amazon'

  buildTargetUrl(product: { name: string; variant?: string; color?: string; sku?: string }, country: string): string {
    const domain = country === 'IN' ? 'amazon.in' : country === 'US' ? 'amazon.com' : `amazon.${country.toLowerCase()}`
    const query = encodeURIComponent(`${product.name} ${product.variant || ''} ${product.color || ''}`.trim())
    return `https://www.${domain}/s?k=${query}`
  }

  buildScraperDescription(product: { name: string; variant?: string; color?: string; sku?: string }, country: string): string {
    return `Extract product name, price with currency, availability status, image URL, and product URL for each ${product.name} listing in the search results`
  }

  normalizeObservation(rawData: unknown, source: string, targetUrl: string): ProductObservation {
    const data = rawData as Record<string, unknown>
    return {
      productName: extractString(rawData, ['product_name', 'title', 'product_title', 'name']) || 'Unknown Product',
      brand: extractString(rawData, ['brand']) || 'Samsung',
      model: extractString(rawData, ['model']),
      variant: extractString(rawData, ['variant', 'storage', 'capacity']),
      color: extractString(rawData, ['color', 'colour']),
      price: extractPrice(rawData),
      currency: extractCurrency(rawData),
      availability: extractAvailability(rawData),
      imageUrl: extractString(rawData, ['image_url', 'image', 'thumbnail']),
      productUrl: extractString(rawData, ['product_url', 'product_page_url', 'url']) || targetUrl,
      source,
      scrapedAt: new Date().toISOString(),
      rawData: data,
    }
  }
}

export class FlipkartAdapter implements SourceAdapter {
  readonly sourceType = 'FLIPKART' as const
  readonly sourceName = 'Flipkart'

  buildTargetUrl(product: { name: string; variant?: string; color?: string; sku?: string }, country: string): string {
    const query = encodeURIComponent(`${product.name} ${product.variant || ''} ${product.color || ''}`.trim())
    return `https://www.flipkart.com/search?q=${query}`
  }

  buildScraperDescription(product: { name: string; variant?: string; color?: string; sku?: string }, country: string): string {
    return `Extract product name, price with currency, availability status, image URL, and product URL for each ${product.name} listing in the search results`
  }

  normalizeObservation(rawData: unknown, source: string, targetUrl: string): ProductObservation {
    return {
      productName: extractString(rawData, ['product_name', 'title', 'product_title', 'name']) || 'Unknown Product',
      brand: extractString(rawData, ['brand']),
      model: extractString(rawData, ['model']),
      variant: extractString(rawData, ['variant', 'storage', 'capacity']),
      color: extractString(rawData, ['color', 'colour']),
      price: extractPrice(rawData),
      currency: extractCurrency(rawData),
      availability: extractAvailability(rawData),
      imageUrl: extractString(rawData, ['image_url', 'image', 'thumbnail']),
      productUrl: extractString(rawData, ['product_url', 'product_page_url', 'url']) || targetUrl,
      source,
      scrapedAt: new Date().toISOString(),
      rawData: rawData as Record<string, unknown>,
    }
  }
}

export function getSourceAdapter(sourceType: SourceType): SourceAdapter {
  switch (sourceType) {
    case 'AMAZON': return new AmazonAdapter()
    case 'FLIPKART': return new FlipkartAdapter()
    default: throw new Error(`Unknown source type: ${sourceType}`)
  }
}
