import type { StoreField } from '@/lib/store/types'

/**
 * What PULSE considers a "plausible" observation — defined once, used twice:
 *
 *   · the validation gate (server) trusts or flags what the collector reads,
 *   · the edit advisor (lab UI) tells operators what the gate will say BEFORE
 *     they inject, so nobody discovers the anomaly rule after the fact.
 *
 * Thresholds live here and nowhere else. If you tune the trust band, both the
 * engine and the lab advice follow automatically.
 */

/** A price RISE beyond +200% of the last verified value ⇒ UNVERIFIED. */
export const PRICE_TRUST_RATIO = 2

/**
 * A price CRASH deeper than −60% of the last verified value ⇒ UNVERIFIED.
 * Drops are bounded by zero, so a symmetric ratio rule would never fire on
 * them — yet a 90%-off "price" is exactly the too-good-to-be-true signal a
 * monitor must hold for human review.
 */
export const PRICE_CRASH_RATIO = 0.6

/** Softer advisor threshold: beyond ±50% we start nudging the operator. */
export const PRICE_CAUTION_RATIO = 0.5

/** Store cards clamp to two lines; longer names are display noise. */
export const PRODUCT_NAME_MAX_LENGTH = 120

/**
 * CSS class tokens the renderer accepts (see sanitizeClassName). Anything
 * else is silently sanitized away — better to catch that while typing.
 */
export const VALID_CLASS_TOKEN = /^[\w\- ]+$/

export type AdviceLevel = 'ok' | 'caution' | 'danger' | 'reject'

export interface EditAdvice {
  /** ok → smooth sailing · caution → legal but notable · danger → gate will react · reject → do not bother injecting. */
  level: AdviceLevel
  headline: string
  detail?: string
}

/** The verified values advice is measured against. */
export interface BaselineValues {
  price: number
  currency: string
  name: string
  availability: string
}

export interface AdvisableEdit {
  field: StoreField
  kind: 'VALUE_CHANGE' | 'CLASS_RENAME' | 'REMOVE_NODE'
  to?: string
}
