import { scrapeHtml } from '@/lib/brightdata/unlocker'
import { classifyRetailer, type RetailerType } from '@/lib/retailers'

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

function parseCarousel(html: string): GoogleProductResult[] {
  const results: GoogleProductResult[] = []
  const seen = new Set<string>()
  const cards = html.split(/<product-viewer-entrypoint/).slice(1)

  for (const card of cards) {
    const labelMatch = card.match(/aria-label="([^"]*Go to product viewer for this item\.)"/)
    const label = labelMatch?.[1]
    if (!label) continue

    const priceMatch = label.match(/Current price: ₹([\d,]+(?:\.\d+)?)/)
    const price = priceMatch ? parsePrice(priceMatch[1]) : 0
    if (!price) continue

    const name = cleanText(label.split('Current price:')[0].replace(/\.\s*$/, ''))
    if (!name) continue

    const retailerMatch = label.match(/^([\s\S]*?)(?:\.\s*)?(?:Rated [\d.]+\s*out of 5|\d+% OFF)/)
    const retailerText = label.match(/([A-Za-z][\w .&'-]*?)(?:\.\s*)?(?:Free delivery|Rated [\d.]+ out of 5)/)
    let retailer = 'Store'
    if (retailerText) retailer = retailerText[1].trim().replace(/\s+& more.*$/, '').trim()

    const ratingMatch = label.match(/Rated ([\d.]+) out of 5/)
    const reviewsMatch = label.match(/Rated [\d.]+ out of 5\.\s*([\dKkMm]+) reviews/)

    const imageMatch = card.match(/data-src="(https:\/\/encrypted-tbn\d?\.gstatic\.com\/[^"]+)"/)

    const key = `${name}|${retailer}`
    if (seen.has(key)) continue
    seen.add(key)

    const retailerInfo = classifyRetailer(retailer)
    results.push({
      name,
      price,
      currency: 'INR',
      imageUrl: imageMatch?.[1],
      retailer: retailerInfo.label,
      retailerType: retailerInfo.type,
      rating: ratingMatch ? parseFloat(ratingMatch[1]) : undefined,
      reviews: reviewsMatch ? parseReviewCount(reviewsMatch[1]) : undefined,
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

export async function googleSearchProducts(query: string): Promise<GoogleProductResult[]> {
  const encoded = encodeURIComponent(query)
  const url = `https://www.google.com/search?q=${encoded}&gl=in&hl=en`

  console.log(`[GOOGLE] Searching: "${query}"`)
  const html = await scrapeHtml(url, '--country in')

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

  console.log(`[GOOGLE] Found ${offers.length} direct offers + ${carousel.length} shopping results`)
  return merged.slice(0, 12)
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