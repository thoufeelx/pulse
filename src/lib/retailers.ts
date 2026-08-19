export type RetailerType = 'AMAZON' | 'FLIPKART' | 'WEB'

export interface RetailerInfo {
  type: RetailerType
  label: string
  domain: string
}

const KNOWN: { match: RegExp; type: RetailerType; label: string; domain: string }[] = [
  { match: /amazon/i, type: 'AMAZON', label: 'Amazon', domain: 'amazon.in' },
  { match: /flipkart/i, type: 'FLIPKART', label: 'Flipkart', domain: 'flipkart.com' },
  { match: /croma/i, type: 'WEB', label: 'Croma', domain: 'croma.com' },
  { match: /samsung/i, type: 'WEB', label: 'Samsung', domain: 'samsung.com' },
  { match: /reliancedigital|reliance/i, type: 'WEB', label: 'Reliance Digital', domain: 'reliancedigital.in' },
  { match: /vijaysales/i, type: 'WEB', label: 'Vijay Sales', domain: 'vijaysales.com' },
  { match: /tatacliq/i, type: 'WEB', label: 'Tata CLiQ', domain: 'tatacliq.com' },
  { match: /myntra/i, type: 'WEB', label: 'Myntra', domain: 'myntra.com' },
  { match: /ajio/i, type: 'WEB', label: 'Ajio', domain: 'ajio.com' },
  { match: /meesho/i, type: 'WEB', label: 'Meesho', domain: 'meesho.com' },
  { match: /jiomart/i, type: 'WEB', label: 'JioMart', domain: 'jiomart.com' },
  { match: /snapdeal/i, type: 'WEB', label: 'Snapdeal', domain: 'snapdeal.com' },
  { match: /paytm/i, type: 'WEB', label: 'Paytm Mall', domain: 'paytmmall.com' },
]

export function classifyRetailer(urlOrName: string): RetailerInfo {
  const text = urlOrName || ''
  for (const known of KNOWN) {
    if (known.match.test(text)) return { type: known.type, label: known.label, domain: known.domain }
  }
  const hostname = (() => {
    try {
      const u = new URL(text.startsWith('http') ? text : `https://${text}`)
      return u.hostname.replace(/^www\./, '')
    } catch {
      return text.toLowerCase()
    }
  })()
  const label = hostname
    .split('.')[0]
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
  return { type: 'WEB', label: label || 'Store', domain: hostname || 'unknown.com' }
}