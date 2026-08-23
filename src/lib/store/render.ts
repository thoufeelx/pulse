import type { StoreField, StorePage, ResolvedField } from './types'

/**
 * Fallback origin for environments with no request scope. Request-aware
 * absolutization lives in server-only `origin.ts`; this module stays pure so
 * client components (the lab panels) can import field helpers safely.
 */
function fallbackOrigin(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL || process.env.STORE_BASE_URL
  if (explicit) return explicit.replace(/\/$/, '')
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL.replace(/\/$/, '')}`
  return 'https://pulse-v1-beige.vercel.app'
}

function absolutizeImageSrc(src: string, origin?: string): string {
  if (/^https?:\/\//i.test(src)) return src
  const base = origin ?? fallbackOrigin()
  return `${base}${src.startsWith('/') ? '' : '/'}${src}`
}

/**
 * Single source of truth for PULSE Mart markup.
 *
 * The storefront page renders cards through renderCardHtml() verbatim, and the
 * Resilience Lab shows operators those exact same lines. Whatever an operator
 * sees in the lab is byte-for-byte what Bright Data's collector scrapes — no
 * parallel representation that could drift.
 */

const BASE_CLASSES: Record<StoreField, string> = {
  name: 'product-name',
  price: 'price-current',
  availability: 'stock-status',
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Class names are operator-editable; keep them to safe token characters. */
export function sanitizeClassName(raw: string): string {
  const cleaned = raw.trim().replace(/[^\w\-\s]/g, '').replace(/\s+/g, ' ')
  return cleaned || BASE_CLASSES.price // never render a class-less scrape target
}

export function formatMoney(amount: number, currency = 'INR'): string {
  if (!Number.isFinite(amount)) return String(amount)
  const symbol = currency === 'INR' ? '₹' : currency === 'USD' ? '$' : `${currency} `
  return `${symbol}${amount.toLocaleString('en-IN')}`
}

function availabilityLabel(value: string): string {
  return value === 'in_stock' ? 'In Stock' : 'Out of Stock'
}

/**
 * Apply the page's edit list over its pristine field values.
 * Edits fold left; the latest edit on a field wins.
 */
export function resolveView(page: StorePage): Record<StoreField, ResolvedField> {
  const view: Record<StoreField, ResolvedField> = {
    name: {
      field: 'name', className: BASE_CLASSES.name,
      text: page.name, dataValue: page.name, removed: false,
      original: { className: BASE_CLASSES.name, text: page.name, dataValue: page.name },
    },
    price: {
      field: 'price', className: BASE_CLASSES.price,
      text: formatMoney(page.price, page.currency), dataValue: String(page.price), removed: false,
      original: { className: BASE_CLASSES.price, text: formatMoney(page.price, page.currency), dataValue: String(page.price) },
    },
    availability: {
      field: 'availability', className: BASE_CLASSES.availability,
      text: availabilityLabel(page.availability), dataValue: page.availability, removed: false,
      original: { className: BASE_CLASSES.availability, text: availabilityLabel(page.availability), dataValue: page.availability },
    },
  }

  for (const edit of page.edits ?? []) {
    const target = view[edit.field]
    if (!target) continue
    if (edit.kind === 'REMOVE_NODE') {
      target.removed = true
    } else if (edit.kind === 'CLASS_RENAME') {
      target.className = sanitizeClassName(edit.to ?? '')
      target.removed = false
    } else if (edit.kind === 'VALUE_CHANGE') {
      const to = (edit.to ?? '').trim()
      if (edit.field === 'price') {
        const n = Number(to.replace(/[^\d.]/g, ''))
        target.text = Number.isFinite(n) && to !== '' ? formatMoney(n, page.currency) : to
        target.dataValue = Number.isFinite(n) && to !== '' ? String(n) : to
      } else {
        target.text = to
        target.dataValue = to
        if (edit.field === 'availability') target.className = `${BASE_CLASSES.availability} ${to === 'In Stock' ? 'in' : 'out'}`
      }
      target.removed = false
    }
  }
  return view
}

/**
 * Absolute base URL of whichever origin is currently serving the request.
 * Bright Data's collector validates extracted image fields as URLs and fails
 * the whole item on relative paths ("src should be valid URL"), so images are
 * stored as plain paths in the database and absolutized at render time —
 * against the incoming host. That way browsers on any deployment (and the
 * collector crawling production) always get valid, reachable absolute URLs.
 */

function imgTag(page: StorePage, name: string, origin?: string): string {
  const src = page.image_url?.trim()
  if (src) return `<img src="${escapeHtml(absolutizeImageSrc(src, origin))}" alt="${escapeHtml(name)}" loading="lazy" />`
  // Honest placeholder when the catalog has no photo — initial letter tile.
  const initial = escapeHtml((name.trim()[0] || '·').toUpperCase())
  return `<span class="media-fallback" role="img" aria-label="${escapeHtml(name)}">${initial}</span>`
}

/** The listing-card markup exactly as served on /pulse_store. */
export function renderCardHtml(page: StorePage, origin?: string): string {
  const v = resolveView(page)
  const off =
    page.mrp && page.mrp > page.price && page.price > 0
      ? Math.round(((page.mrp - page.price) / page.mrp) * 100)
      : null

  const ratingRow =
    page.rating != null
      ? `\n    <div class="rating-row"><span class="rating-star">★</span> ${page.rating.toFixed(1)} <span class="rating-count">(${(page.reviews ?? 0).toLocaleString('en-IN')} ratings)</span></div>`
      : ''

  return [
    `<article class="product-card" data-slug="${escapeHtml(page.slug)}">`,
    `  <a class="card-media" href="/pulse_store/p/${encodeURIComponent(page.slug)}">`,
    `    ${imgTag(page, page.name, origin)}`,
    `  </a>`,
    `  <div class="card-body">`,
    v.name.removed
      ? `    <!-- product-name element removed -->`
      : `    <h2 class="${escapeHtml(v.name.className)}">${escapeHtml(v.name.text)}</h2>${ratingRow}`,
    v.price.removed
      ? `    <!-- price element removed -->`
      : `    <div class="price-row"><span class="${escapeHtml(v.price.className)}" data-price="${escapeHtml(v.price.dataValue)}">${escapeHtml(v.price.text)}</span>${
          page.mrp ? `<span class="price-mrp">${formatMoney(page.mrp, page.currency)}</span>` : ''
        }${off !== null ? `<span class="discount-badge">${off}% off</span>` : ''}</div>`,
    v.availability.removed
      ? `    <!-- stock-status element removed -->`
      : `    <span class="${escapeHtml(v.availability.className)}">${escapeHtml(v.availability.text)}</span>`,
    `    <button class="add-cart" type="button">Add to Cart</button>`,
    `  </div>`,
    `</article>`,
  ].join('\n')
}

/**
 * Per-field code lines for the lab panels — extracted from renderCardHtml so
 * they can never disagree with the live page.
 */
export interface FieldLine {
  field: StoreField
  label: string
  html: string
}

export function renderFieldLines(page: StorePage): FieldLine[] {
  const v = resolveView(page)
  const lines: FieldLine[] = []

  lines.push(
    v.name.removed
      ? { field: 'name', label: 'Product name', html: `<!-- removed -->` }
      : { field: 'name', label: 'Product name', html: `<h2 class="${escapeHtml(v.name.className)}">${escapeHtml(v.name.text)}</h2>` },
  )
  lines.push(
    v.price.removed
      ? { field: 'price', label: 'Price', html: `<!-- removed -->` }
      : { field: 'price', label: 'Price', html: `<span class="${escapeHtml(v.price.className)}" data-price="${escapeHtml(v.price.dataValue)}">${escapeHtml(v.price.text)}</span>` },
  )
  lines.push(
    v.availability.removed
      ? { field: 'availability', label: 'Availability', html: `<!-- removed -->` }
      : { field: 'availability', label: 'Availability', html: `<span class="${escapeHtml(v.availability.className)}">${escapeHtml(v.availability.text)}</span>` },
  )
  return lines
}
