import { unlockerHtml } from './http-client'

export interface LiveSearchResult {
  name: string
  brand?: string
  price: number
  currency: string
  imageUrl?: string
  productUrl: string
  source: 'AMAZON' | 'FLIPKART' | 'WEB'
}

function cleanText(s: string): string {
  return s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

function parseAmazonHtml(html: string): LiveSearchResult[] {
  const results: LiveSearchResult[] = []
  const seen = new Set<string>()
  const chunks = html.split(/<div role="listitem"/).slice(1)

  for (const chunk of chunks) {
    const asinMatch = chunk.match(/data-asin="([A-Z0-9]{10})"/)
    const asin = asinMatch?.[1]
    if (!asin || seen.has(asin)) continue

    const titleMatch = chunk.match(/<h2[^>]*aria-label="([^"]+)"/)
    const titleFallback = chunk.match(/<h2[^>]*>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>\s*<\/h2>/)
    const name = cleanText(titleMatch?.[1] || titleFallback?.[1] || '')
    if (!name) continue

    const priceMatch = chunk.match(/class="a-price-whole"[^>]*>([\d,]+)/)
    const offscreen = chunk.match(/class="a-offscreen"[^>]*>₹?\s*([\d,]+(?:\.\d+)?)/)
    const priceStr = (offscreen?.[1] || priceMatch?.[1] || '').replace(/[^\d.]/g, '')
    const price = parseFloat(priceStr)
    if (!price) continue

    const imageMatch = chunk.match(/class="s-image"[^>]*src="([^"]+)"/)
    const urlMatch = chunk.match(/href="([^"]*\/dp\/[A-Z0-9]{10})[^"]*"/)

    seen.add(asin)
    results.push({
      name,
      brand: name.split(' ')[0],
      price,
      currency: 'INR',
      imageUrl: imageMatch?.[1],
      productUrl: urlMatch?.[1]?.startsWith('http') ? urlMatch[1] : `https://www.amazon.in${urlMatch?.[1] || `/dp/${asin}`}`,
      source: 'AMAZON',
    })
    if (results.length >= 12) break
  }

  return results
}

function parseFlipkartHtml(html: string): LiveSearchResult[] {
  const results: LiveSearchResult[] = []
  
  // Try multiple selectors for Flipkart product cards
  const selectors = [
    /<a[^>]*class="[^"]*s1Q9rs[^"]*"/,  // old selector
    /<a[^>]*class="[^"]*_1fQZEK[^"]*"/, // another common class
    /<div[^>]*class="[^"]*_1AtVbE[^"]*"/, // product container
  ]
  
  let chunks: string[] = []
  for (const selector of selectors) {
    chunks = html.split(selector).slice(1)
    if (chunks.length > 1) break
  }
  
  if (chunks.length <= 1) {
    // Fallback: try to find product-like patterns
    chunks = html.split(/<a[^>]*href="[^"]*\/p\/[^"]*"/).slice(1)
  }

  for (const chunk of chunks) {
    const end = chunk.indexOf('</a>') > 0 ? chunk.indexOf('</a>') : 
                chunk.indexOf('</div>') > 0 ? chunk.indexOf('</div>') : chunk.length
    const card = chunk.slice(0, end)
    const name = cleanText(card)
    if (!name || name.length < 3) continue

    const priceMatch = card.match(/₹\s*([\d,]+(?:\.\d+)?)/)
    const price = parseFloat((priceMatch?.[1] || '').replace(/,/g, ''))
    if (!price) continue

    const imageMatch = card.match(/src="([^"]+)"/)
    const urlMatch = card.match(/href="([^"]+)"/)

    results.push({
      name,
      brand: name.split(' ')[0],
      price,
      currency: 'INR',
      imageUrl: imageMatch?.[1]?.startsWith('http') ? imageMatch[1] : undefined,
      productUrl: urlMatch?.[1]?.startsWith('http') ? urlMatch[1] : `https://www.flipkart.com${urlMatch?.[1] || ''}`,
      source: 'FLIPKART',
    })
    if (results.length >= 12) break
  }

  return results
}

function parseCromaHtml(html: string): LiveSearchResult[] {
  const results: LiveSearchResult[] = []
  const seen = new Set<string>()
  // Croma uses product cards with data-pid
  const chunks = html.split(/<div[^>]*class="[^"]*product[^"]*"/).slice(1)

  for (const chunk of chunks) {
    const pidMatch = chunk.match(/data-pid="([^"]+)"/)
    const pid = pidMatch?.[1]
    if (!pid || seen.has(pid)) continue

    const nameMatch = chunk.match(/<h3[^>]*>([\s\S]*?)<\/h3>/) || chunk.match(/title="([^"]+)"/)
    const name = cleanText(nameMatch?.[1] || '')
    if (!name) continue

    const priceMatch = chunk.match(/₹\s*([\d,]+(?:\.\d+)?)/) || chunk.match(/class="[^"]*price[^"]*"[^>]*>([\s\S]*?)<\/span>/)
    const price = parseFloat((priceMatch?.[1] || '').replace(/[^\d.]/g, ''))
    if (!price) continue

    const imageMatch = chunk.match(/src="([^"]+)"/)
    const urlMatch = chunk.match(/href="([^"]+)"/)

    seen.add(pid)
    results.push({
      name,
      brand: name.split(' ')[0],
      price,
      currency: 'INR',
      imageUrl: imageMatch?.[1]?.startsWith('http') ? imageMatch[1] : undefined,
      productUrl: urlMatch?.[1]?.startsWith('http') ? urlMatch[1] : `https://www.croma.com${urlMatch?.[1] || ''}`,
      source: 'WEB',
    })
    if (results.length >= 12) break
  }

  return results
}

// `extraArgs` existed for CLI flags (e.g. "--country in") — the HTTP unlocker
// handles geo on the zone side, so they are accepted and ignored.
export async function scrapeHtml(url: string, _extraArgs = ''): Promise<string> {
  return unlockerHtml(url)
}

export async function liveSearchProducts(query: string, source: 'AMAZON' | 'FLIPKART' | 'WEB' = 'AMAZON'): Promise<LiveSearchResult[]> {
  const encoded = encodeURIComponent(query)
  let url: string
  let parser: (html: string) => LiveSearchResult[]
  switch (source) {
    case 'AMAZON':
      url = `https://www.amazon.in/s?k=${encoded}`
      parser = parseAmazonHtml
      break
    case 'FLIPKART':
      url = `https://www.flipkart.com/search?q=${encoded}`
      parser = parseFlipkartHtml
      break
    case 'WEB':
    default:
      url = `https://www.croma.com/search?q=${encoded}`
      parser = parseCromaHtml
      break
  }

  console.log(`[SEARCH] ${source} query: "${query}"`)
  const stdout = await scrapeHtml(url)

  const results = parser(stdout)
  console.log(`[SEARCH] ${source} found ${results.length} products`)
  return results
}