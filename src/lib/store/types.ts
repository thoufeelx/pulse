/**
 * PULSE Mart — the demo storefront.
 *
 * The store is a real, publicly served ecommerce page rendered from the
 * `store_pages` table. It exists so the Resilience Lab can break REAL markup
 * and let Bright Data repair it for real — every value on the page comes from
 * the monitored catalog (products + verified observations), never invented.
 */

/** Fields of a store listing card that operators can edit in the lab. */
export type StoreField = 'name' | 'price' | 'availability'

/**
 * A structured edit applied over the pristine template at render time.
 * Restoring the store means resetting the page's edits to [].
 */
export interface StoreEdit {
  field: StoreField
  /** VALUE_CHANGE rewrites the text/data attribute; CLASS_RENAME renames the
   *  CSS class (kills the scraper's selector); REMOVE_NODE drops the element. */
  kind: 'VALUE_CHANGE' | 'CLASS_RENAME' | 'REMOVE_NODE'
  /** New value (VALUE_CHANGE) or new class name (CLASS_RENAME). */
  to?: string
}

/** One row of the `store_pages` table. */
export interface StorePage {
  id: string
  slug: string
  product_id: string | null
  name: string
  brand: string | null
  description: string | null
  price: number
  mrp: number | null
  currency: string
  availability: string
  image_url: string | null
  rating: number | null
  reviews: number | null
  edits: StoreEdit[]
  revision: number
  /** Present on rows read from the DB (used for stale-edit sweeps). */
  created_at?: string
  updated_at?: string
}

/** A field as actually served after edits are applied. */
export interface ResolvedField {
  field: StoreField
  /** CSS class on the live element (after CLASS_RENAME). */
  className: string
  /** Visible text on the live element (after VALUE_CHANGE). */
  text: string
  /** Machine-readable value kept in sync with the visible text. */
  dataValue: string
  removed: boolean
  /** The pristine values this field started with (for lab diffing). */
  original: { className: string; text: string; dataValue: string }
}
