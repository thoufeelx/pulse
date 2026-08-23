import type { StoreField } from '@/lib/store/types'
import {
  PRICE_CAUTION_RATIO,
  PRICE_CRASH_RATIO,
  PRICE_TRUST_RATIO,
  PRODUCT_NAME_MAX_LENGTH,
  VALID_CLASS_TOKEN,
  type AdviceLevel,
  type BaselineValues,
  type EditAdvice,
  type AdvisableEdit,
} from './rules'

/**
 * The lab's edit advisor — a pre-flight for operator edits.
 *
 * It runs the SAME plausibility rules as the production validation gate (see
 * rules.ts) but speaks human: instead of a post-hoc UNVERIFIED verdict, the
 * operator sees, while typing, whether the gate would pass, flag or reject
 * their value — with the reasoning spelled out.
 *
 * Pure and synchronous, so the UI can afford it on every keystroke.
 */

function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`
}

function advisePrice(to: string, baseline: BaselineValues): EditAdvice {
  const cleaned = to.replace(/[^\d.]/g, '')
  const proposed = Number(cleaned)
  if (!to.trim() || !Number.isFinite(proposed) || proposed <= 0) {
    return {
      level: 'reject',
      headline: 'Enter a positive number — the collector normalizes digits only.',
    }
  }

  const rise = (proposed - baseline.price) / baseline.price
  const crash = -rise
  const pct = rise * 100
  const signedPct = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`

  if (rise > PRICE_TRUST_RATIO) {
    return {
      level: 'danger',
      headline: `${formatINR(proposed)} is ${signedPct} vs the verified baseline — beyond the +${PRICE_TRUST_RATIO * 100}% trust band.`,
      detail: `The collector will read it fine — but expect UNVERIFIED at the gate, not an automatic publish.`,
    }
  }

  if (crash >= PRICE_CRASH_RATIO) {
    return {
      level: 'danger',
      headline: `${formatINR(proposed)} is ${signedPct} vs the verified baseline — inside the too-good-to-be-true band.`,
      detail: `A drop that deep below ${formatINR(baseline.price)} usually means a typo, a coupon artifact or a scam listing. If your research genuinely says so, inject anyway: the collector will read it, then the gate holds it UNVERIFIED for human review instead of publishing.`,
    }
  }

  if (Math.abs(pct) / 100 > PRICE_CAUTION_RATIO) {
    return {
      level: 'caution',
      headline: `Big move: ${signedPct} vs ${formatINR(baseline.price)}.`,
      detail: 'Still inside the trust bands, so PULSE will treat it as a legitimate site update and auto-trust it. Worth double-checking your research first.',
    }
  }

  return {
    level: 'ok',
    headline: `Plausible — within the trust band around ${formatINR(baseline.price)}.`,
    detail: 'The collector should read it and the gate should pass it as a routine update.',
  }
}

function adviseName(to: string): EditAdvice {
  const value = to.trim()
  if (!value) {
    return { level: 'reject', headline: 'The product name cannot be empty.' }
  }
  if (value.length > PRODUCT_NAME_MAX_LENGTH) {
    return {
      level: 'reject',
      headline: `Keep names to ${PRODUCT_NAME_MAX_LENGTH} characters.`,
      detail: 'Longer names overflow the store card layout and get clamped mid-word.',
    }
  }
  if (/[<>]/.test(value)) {
    return {
      level: 'danger',
      headline: 'Angle brackets will be HTML-escaped on render.',
      detail: 'They cannot break out of the page, but they will garble the text the collector extracts.',
    }
  }
  if (!value.includes(' ') && value.length > 30) {
    return {
      level: 'caution',
      headline: 'One giant unbroken word — cards will wrap badly.',
      detail: 'Real product names contain spaces between brand and model.',
    }
  }
  return { level: 'ok', headline: 'Valid product name.' }
}

function adviseAvailability(to: string): EditAdvice {
  const value = to.trim()
  if (/^(in[ _-]?stock)$/i.test(value) || /^(out[ _-]?of[ _-]?stock)$/i.test(value)) {
    return { level: 'ok', headline: 'Known stock phrase — extraction maps it cleanly.' }
  }
  if (/in stock/i.test(value)) {
    return { level: 'ok', headline: 'Reads as in-stock to the extractor.' }
  }
  if (/out of stock|sold out|unavailable/i.test(value)) {
    return { level: 'ok', headline: 'Reads as out-of-stock to the extractor.' }
  }
  if (!value) {
    return { level: 'reject', headline: 'Availability cannot be empty.' }
  }
  return {
    level: 'caution',
    headline: `"${value}" is not a phrase the extractor knows.`,
    detail: 'Stick to "In Stock" / "Out of Stock" phrasing so normalization stays unambiguous.',
  }
}

function adviseClassName(field: StoreField, to: string): EditAdvice {
  const value = to.trim()
  if (!value) {
    return { level: 'reject', headline: 'Give the new class a name.' }
  }
  if (!VALID_CLASS_TOKEN.test(value)) {
    return {
      level: 'reject',
      headline: 'Letters, digits, hyphens, underscores and spaces only.',
      detail: 'Anything else is stripped by the sanitizer before render.',
    }
  }
  if (field === 'price') {
    return {
      level: 'danger',
      headline: 'This kills the collector’s price selector.',
      detail:
        'Extraction should fail on the next crawl and Bright Data’s AI repair takes over for real. That is the interesting demo — just know what you invited.',
    }
  }
  return {
    level: 'caution',
    headline: `The scraper loses its "${field}" selector too.`,
    detail: 'Matching can fall back to the product URL/name, so this may heal without a repair job.',
  }
}

function adviseRemoveNode(field: StoreField): EditAdvice {
  if (field === 'price' || field === 'name') {
    return {
      level: 'danger',
      headline: `Removing the ${field} element deletes data the collector must read.`,
      detail: 'Expect extraction to fail on the live page and Bright Data’s repair to take over. Verified path — this is how the one-click demo breaks things.',
    }
  }
  return {
    level: 'caution',
    headline: 'Stock status disappears from the card.',
    detail: 'Extraction can survive without it, but the observation will lose its availability signal.',
  }
}

/**
 * Advise on ONE armed edit against the session's verified baseline.
 */
export function adviseEdit(edit: AdvisableEdit, baseline: BaselineValues): EditAdvice {
  switch (edit.kind) {
    case 'VALUE_CHANGE':
      if (edit.field === 'price') return advisePrice(edit.to ?? '', baseline)
      if (edit.field === 'name') return adviseName(edit.to ?? '')
      return adviseAvailability(edit.to ?? '')
    case 'CLASS_RENAME':
      return adviseClassName(edit.field, edit.to ?? '')
    case 'REMOVE_NODE':
      return adviseRemoveNode(edit.field)
  }
}

/** The single harshest advice across all armed edits — drives the CTA styling. */
export function worstAdvice(adviceList: EditAdvice[]): EditAdvice | null {
  const order: AdviceLevel[] = ['reject', 'danger', 'caution', 'ok']
  return (
    adviceList
      .slice()
      .sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level))[0] ?? null
  )
}
