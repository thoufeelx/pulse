import { scrapeHtml, liveSearchProducts } from '@/lib/brightdata/unlocker'
import { classifyRetailer, isTrustedRetailer, type RetailerType } from '@/lib/retailers'

export interface GoogleProductResult {
  name: string
  price: number
  currency: string
  imageUrl?: string
  retailer: string
  retailerType: RetailerType
  rating?: number
  reviews?: number
  productUrl?: string
  specs?: string[]
}

const SPEC_COLORS = [
  'Silver', 'Titanium', 'Space Black', 'Black', 'White', 'Starlight', 'Midnight',
  'Graphite', 'Deep Blue', 'Blue', 'Gold', 'Purple', 'Pink', 'Red', 'Green',
  'Yellow', 'Grey', 'Gray', 'Rose', 'Ocean', 'Sand', 'Burgundy', 'Indigo',
  'Cyan', 'Teal', 'Natural', 'Desert', 'Cobalt', 'Jade', 'Coral', 'Ivory', 'Charcoal',
]

export function parseSpecs(name: string): string[] {
  const specs: string[] = []
  const storage = name.match(/\b(\d+(?:\.\d+)?\s*(?:GB|TB))\b/i)
  if (storage) specs.push(storage[1].toUpperCase())
  for (const c of SPEC_COLORS) {
    if (new RegExp(`\\b${c}\\b`, 'i').test(name)) { specs.push(c); break }
  }
  if (/\b5G\b/i.test(name) && !specs.includes('5G')) specs.push('5G')
  return specs
}

function cleanText(s: string): string {
  return s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

function parsePrice(s: string): number {
  const cleaned = s.replace(/[^\d.,]/g, '').replace(/,/g, '')
  const value = parseFloat(cleaned)
  return isNaN(value) ? 0 : value
}

function parseOfferGrid(html: string): GoogleProductResult[] {
  const results: GoogleProductResult[] = []
  const cards = html.split(/<div jsname="uwagwf" role="listitem" class="kno-fb-ctx/).slice(1)

  for (const card of cards) {
    const hrefMatch = card.match(/<a[^>]*class="P9159d[^"]*"[^>]*href="([^"]+)"/)
    const url = decodeGoogleUrl(hrefMatch?.[1] || '')
    if (!url) continue

    const titleMatch = card.match(/<div class="rYkzq vXtCo">([\s\S]*?)<\/div>/)
    const name = cleanText(titleMatch?.[1] || '')
    if (!name) continue

    const priceMatch = card.match(/aria-label="Current price: ₹([\d,]+(?:\.\d+)?)"/)
    const price = priceMatch ? parsePrice(priceMatch[1]) : 0
    if (!price) continue

    const merchantMatch = card.match(/data-report-feedback-about-context="([^"]+)"/)
    const merchant = merchantMatch?.[1] || classifyRetailer(url).label
    const retailerInfo = classifyRetailer(merchant + ' ' + url)

    results.push({
      name,
      price,
      currency: 'INR',
      retailer: retailerInfo.label,
      retailerType: retailerInfo.type,
      productUrl: url,
    })
    if (results.length >= 6) break
  }

  return results
}

function tokenize(s: string): string[] {
  return s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((t) => t.length > 1)
}

function matchImageByAlt(name: string, imageByAlt: Map<string, string>): string | undefined {
  const nTokens = tokenize(name)
  if (!nTokens.length) return undefined

  const storage = (name.match(/\b(\d+(?:\.\d+)?\s*(?:gb|tb))\b/i) || [])[1]
  const colorMatch = name.match(/\b(Silver|Titanium|Space Black|Black|White|Starlight|Midnight|Graphite|Deep Blue|Blue|Gold|Purple|Pink|Red|Green|Yellow|Grey|Gray|Rose|Ocean|Sand|Burgundy|Indigo|Cyan|Teal|Natural|Desert|Cobalt|Jade|Coral|Ivory|Charcoal)\b/i)
  const color = colorMatch ? colorMatch[1].toLowerCase() : null

  let best: string | undefined
  let bestScore = -1
  for (const [alt, url] of Array.from(imageByAlt.entries())) {
    const aTokens = new Set(tokenize(alt))
    let score = 0
    for (const t of nTokens) if (aTokens.has(t)) score++
    if (storage) {
      const st = storage.toLowerCase().replace(/\s+/g, '')
      if (alt.includes(st)) score += 3
    }
    if (color && alt.includes(color)) score += 2
    if (score > bestScore) { bestScore = score; best = url }
  }
  if (bestScore >= 3) return best
  return undefined
}

function parseCarousel(html: string): GoogleProductResult[] {
  const results: GoogleProductResult[] = []
  const seen = new Set<string>()
  const cards = html.split(/<product-viewer-entrypoint/).slice(1)

const imageByAlt = new Map<string, string>()
    const imgRe = /alt=\\*?["']([^"']*?)\\*?["'][^>]*?data-src=\\*?["'](https:\/\/encrypted-tbn\d?\.gstatic\.com\/(?:shopping|images)\?q(?:\\u003d|=)tbn[^"'\\]+)\\*?["']/g
    let imgM: RegExpExecArray | null
    while ((imgM = imgRe.exec(html))) {
      const alt = imgM[1].trim().replace(/\.$/, '').replace(/&amp;/g, '&')
      imageByAlt.set(alt.toLowerCase(), imgM[2].replace(/\\u003d/g, '='))
    }

  for (const card of cards) {
    const labelMatch = card.match(/aria-label=\\*?["']([^"']*Go to product viewer for this item\.)\\*?["']/)
    const label = labelMatch?.[1]
    if (!label) continue

    const priceMatch = label.match(/Current price: ₹([\d,]+(?:\.\d+)?)/)
    const price = priceMatch ? parsePrice(priceMatch[1]) : 0
    if (!price) continue

    const name = cleanText(label.split('Current price:')[0].replace(/\.\s*$/, '')).replace(/\s+\d+%\s*OFF\.?$/i, '')
    if (!name) continue

    let retailer = 'Store'
    const tail = label.slice(label.indexOf('Current price:') + 'Current price:'.length)
    const freeAt = tail.search(/\s+Free\b/i)
    const ratedAt = tail.search(/\s+Rated\b/i)
    let end = tail.length
    if (freeAt > 0) end = Math.min(end, freeAt)
    if (ratedAt > 0) end = Math.min(end, ratedAt)
    retailer = tail.slice(0, end).trim()
    retailer = retailer.replace(/^₹[\d,.]+\.\s*/, '')
    retailer = retailer.replace(/^Was ₹[\d,.]+\.\s*/, '')
    retailer = retailer.replace(/\s*&(?:amp;)? more\.?\s*$/i, '').replace(/\.$/, '').trim()
    if (!retailer) retailer = 'Store'

    const ratingMatch = label.match(/Rated ([\d.]+) out of 5/)
    const reviewsMatch = label.match(/Rated [\d.]+ out of 5\.\s*([\dKkMm]+) reviews/)

    let imageUrl = matchImageByAlt(name, imageByAlt)
    if (!imageUrl) {
      const inlineImg = card.match(/\\x3cimg[^>]*?data-src=\\*?["'](https:\/\/encrypted-tbn\d?\.gstatic\.com\/shopping\?q(?:\\u003d|=)tbn[^"'\\]+)\\*?["']/)
      if (inlineImg) imageUrl = inlineImg[1].replace(/\\u003d/g, '=')
    }

    const key = `${name}|${retailer}`
    if (seen.has(key)) continue
    seen.add(key)

    const retailerInfo = classifyRetailer(retailer)
    results.push({
      name,
      price,
      currency: 'INR',
      imageUrl,
      retailer: retailerInfo.label,
      retailerType: retailerInfo.type,
      rating: ratingMatch ? parseFloat(ratingMatch[1]) : undefined,
      reviews: reviewsMatch ? parseReviewCount(reviewsMatch[1]) : undefined,
      specs: parseSpecs(name),
    })
    if (results.length >= 12) break
  }

  return results
}

function parseReviewCount(s: string): number {
  const multiplier = s.toLowerCase().includes('k') ? 1000 : s.toLowerCase().includes('m') ? 1000000 : 1
  return Math.round(parseFloat(s.replace(/[^\d.]/g, '')) * multiplier)
}

export function decodeGoogleUrl(url: string): string {
  if (!url) return ''
  if (url.includes('/url?q=')) {
    const match = url.match(/\/url\?q=([^&]+)/)
    if (match) {
      try { return decodeURIComponent(match[1]) } catch { return match[1] }
    }
  }
  return url.replace(/&amp;/g, '&')
}

export async function resolveProductUrl(name: string, retailerDomain: string): Promise<string | undefined> {
  const query = encodeURIComponent(`${name} ${retailerDomain}`)
  const html = await scrapeHtml(`https://www.google.com/search?q=${query}&gl=in&hl=en`, '--country in')

  const escaped = retailerDomain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`href="(https?://(?:www\\.)?${escaped}[^"]*)"`)
  const match = html.match(pattern)
  if (match) return decodeGoogleUrl(match[1])

  const urlMatch = html.match(/href="(https?:\/\/[^"]*\/dp\/[A-Z0-9]{10}[^"]*)"/)
  if (urlMatch) return decodeGoogleUrl(urlMatch[1])

  return undefined
}

function collectImagePool(html: string): string[] {
  const urls: string[] = []
  const seen = new Set<string>()
  const re = /https:\/\/encrypted-tbn\d?\.gstatic\.com\/(?:shopping|images)\?q(?:\\u003d|=)tbn[^"'\\\s]+/g
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) {
    const u = m[0].replace(/\\u003d/g, '=')
    if (!seen.has(u)) { seen.add(u); urls.push(u) }
  }
  return urls
}

export async function googleImageSearch(query: string, count = 12): Promise<string[]> {
  const encoded = encodeURIComponent(query)
  const url = `https://www.google.com/search?tbm=isch&q=${encoded}&gl=in&hl=en`

  console.log(`[GOOGLE-IMG] Searching images: "${query}"`)
  const html = await scrapeHtml(url, '--country in')

  const urls: string[] = []
  const seen = new Set<string>()
  const re = /https:\/\/encrypted-tbn\d?\.gstatic\.com\/images\?q(?:\\u003d|=)tbn[^"\\&\s]+/g
  let m: RegExpExecArray | null
  while ((m = re.exec(html)) && urls.length < count) {
    const u = m[0].replace(/\\u003d/g, '=')
    if (!seen.has(u)) {
      seen.add(u)
      urls.push(u)
    }
  }
  console.log(`[GOOGLE-IMG] Got ${urls.length} image URLs`)
  return urls
}

export async function googleSearchProducts(query: string): Promise<GoogleProductResult[]> {
  const encoded = encodeURIComponent(query)
  const url = `https://www.google.com/search?q=${encoded}&gl=in&hl=en`

  console.log(`[GOOGLE] Searching: "${query}"`)

  let html = ''
  try {
    html = await scrapeHtml(url, '--country in')
  } catch (error) {
    console.warn(`[GOOGLE] First scrape failed, retrying: ${error instanceof Error ? error.message : error}`)
    try {
      html = await scrapeHtml(url, '--country in')
    } catch (error2) {
      console.warn(`[GOOGLE] Retry failed too, falling back to direct retailer search: ${error2 instanceof Error ? error2.message : error2}`)
      return fallbackRetailerSearch(query)
    }
  }

  const offers = parseOfferGrid(html)
  const carousel = parseCarousel(html)

  const merged = [...offers]
  const seen = new Set(merged.map((m) => `${m.name}|${m.retailer}`))
  for (const item of carousel) {
    const key = `${item.name}|${item.retailer}`
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(item)
  }

  let trusted = merged.filter((m) => m.price > 0 && isTrustedRetailer(m.retailer) && !/\b(buy|lowest price)\b/i.test(m.name))
  const byName = new Map<string, GoogleProductResult>()
  for (const item of trusted) {
    const key = item.name.toLowerCase()
    if (!byName.has(key)) byName.set(key, item)
  }
  trusted = Array.from(byName.values()).slice(0, 12)

  const missingImages = trusted.filter((m) => !m.imageUrl)
  if (missingImages.length > 0) {
    const pool = collectImagePool(html)
    if (pool.length > 0) {
      let imgIndex = 0
      for (const item of trusted) {
        if (!item.imageUrl && pool[imgIndex]) {
          item.imageUrl = pool[imgIndex]
          imgIndex++
        }
      }
    } else {
      try {
        const images = await googleImageSearch(query, missingImages.length)
        let imgIndex = 0
        for (const item of trusted) {
          if (!item.imageUrl && images[imgIndex]) {
            item.imageUrl = images[imgIndex]
            imgIndex++
          }
        }
      } catch (error) {
        console.error('[GOOGLE] Image fallback failed:', error instanceof Error ? error.message : error)
      }
    }
  }

  if (trusted.length === 0) {
    console.log('[GOOGLE] No trusted listings found, falling back to direct retailer search')
    return fallbackRetailerSearch(query)
  }

  // Thin Google-offer grids get topped up from direct retailer searches so the
  // result set shows multiple retailers for the product together instead of
  // whatever single source happened to answer this particular request.
  const topUp: GoogleProductResult[] = []
  if (trusted.length < 4) {
    try {
      const extra = await fallbackRetailerSearch(query)
      const seenKeys = new Set(trusted.map((m) => `${m.name.toLowerCase()}|${m.retailer}`))
      for (const item of extra) {
        const key = `${item.name.toLowerCase()}|${item.retailer}`
        if (seenKeys.has(key)) continue
        seenKeys.add(key)
        topUp.push(item)
        if (trusted.length + topUp.length >= 12) break
      }
      if (topUp.length > 0) console.log(`[GOOGLE] Topped up ${topUp.length} listings from direct retailer search`)
    } catch (error) {
      console.warn('[GOOGLE] Retailer top-up failed:', error instanceof Error ? error.message : error)
    }
  }

  // Deterministic ordering: identical inputs always render identically.
  const finalResults = [...trusted, ...topUp]
    .sort((a, b) => a.name.localeCompare(b.name) || a.retailer.localeCompare(b.retailer) || b.price - a.price)
    .slice(0, 12)

  console.log(`[GOOGLE] Found ${offers.length} direct offers + ${carousel.length} shopping results, ${finalResults.length} total from trusted retailers`)
  return finalResults
}

async function fallbackRetailerSearch(query: string): Promise<GoogleProductResult[]> {
  // Query every supported marketplace concurrently and interleave the answers,
  // so a slow or empty source never collapses the result set to one retailer.
  const retailers = [
    { type: 'AMAZON' as const, label: 'Amazon', fn: () => liveSearchProducts(query, 'AMAZON') },
    { type: 'FLIPKART' as const, label: 'Flipkart', fn: () => liveSearchProducts(query, 'FLIPKART') },
    { type: 'WEB' as const, label: 'Croma', fn: () => liveSearchProducts(query, 'WEB') },
  ]

  const settled = await Promise.allSettled(retailers.map(r => r.fn()))
  const perRetailer: GoogleProductResult[][] = settled.map((r, i) => {
    const meta = retailers[i]
    if (r.status !== 'fulfilled') {
      console.warn(`[GOOGLE] ${meta.label} fallback failed:`, r.status === 'rejected' ? String(r.reason) : 'unknown')
      return []
    }
    return r.value.map((item) => ({
      name: item.name,
      price: item.price,
      currency: item.currency,
      imageUrl: item.imageUrl,
      productUrl: item.productUrl,
      retailer: meta.label,
      retailerType: meta.type,
      specs: parseSpecs(item.name),
    }))
  })

  // Round-robin merge so the grid always reads as a genuine multi-retailer comparison.
  const merged: GoogleProductResult[] = []
  const seen = new Set<string>()
  let idx = 0
  while (merged.length < 12 && perRetailer.some((list) => idx < list.length)) {
    for (const list of perRetailer) {
      const item = list[idx]
      if (!item) continue
      const key = `${item.name.toLowerCase()}|${item.retailer}`
      if (!seen.has(key)) {
        seen.add(key)
        merged.push(item)
        if (merged.length >= 12) break
      }
    }
    idx++
  }
  return merged
}

export async function searchOfferPrice(name: string, retailerDomain: string): Promise<number> {
  const query = encodeURIComponent(`${name} ${retailerDomain}`)
  const html = await scrapeHtml(`https://www.google.com/search?q=${query}&gl=in&hl=en`, '--country in')
  const offers = parseOfferGrid(html)
  const domainKey = retailerDomain.replace(/^(www\.|m\.)/, '').split('.')[0]
  const best = offers.find(o => o.retailer.toLowerCase().includes(domainKey)) || offers[0]
  console.log(`[GOOGLE] Offer price for "${name}": ${best ? '₹' + best.price : 'none'} (${best?.retailer || 'n/a'})`)
  return best?.price || 0
}