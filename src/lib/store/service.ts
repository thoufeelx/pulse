import { supabase } from '@/lib/db/supabase'
import type { StoreEdit, StorePage } from './types'

/**
 * Data access for PULSE Mart (`store_pages`) and persistent lab sessions
 * (`lab_sessions` / `lab_events`). Seeding is derived strictly from the real
 * monitored catalog — a product only appears in the store if it exists in
 * `products` and has at least one recorded observation to price it honestly.
 */

export class StoreSchemaMissingError extends Error {
  constructor() {
    super(
      'PULSE Mart tables are missing. Apply db/store-schema.sql in the Supabase SQL editor once.'
    )
    this.name = 'StoreSchemaMissingError'
  }
}

function isMissingRelation(err: { code?: string; message?: string }): boolean {
  return err?.code === '42P01' || /relation .* does not exist|Could not find the table/i.test(err?.message ?? '')
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60) || 'product'
}

/** Latest observation per product, preferring VERIFIED rows. */
async function latestObservation(productId: string) {
  const { data } = await supabase
    .from('price_observations')
    .select('price, currency, availability, image_url, validation_status, observed_at')
    .eq('product_id', productId)
    .order('validation_status', { ascending: true }) // FAILED < UNVERIFIED < VERIFIED alphabetically… see below
    .order('observed_at', { ascending: false })
    .limit(20)
  if (!data?.length) return null
  // Postgres orders enums as text here; pick newest VERIFIED explicitly,
  // falling back to the newest row of any status rather than inventing a price.
  const verified = data.find((r) => r.validation_status === 'VERIFIED') ?? data[0]
  return verified
}

/**
 * Idempotently mirror up to `limit` monitored catalog products into the store.
 * Called lazily before the storefront and the lab read — no manual step.
 */
export async function seedStoreFromCatalog(limit = 3): Promise<StorePage[]> {
  const existing = await listStorePages().catch((err) => {
    if (isMissingRelation(err)) throw new StoreSchemaMissingError()
    throw err
  })
  const have = new Set(existing.map((p) => p.product_id))
  const slots = limit - existing.length
  if (slots <= 0) return existing

  const { data: products } = await supabase
    .from('products')
    .select('id, name, brand, description, image_url')
    .order('created_at')
    .limit(limit * 3)
  if (!products?.length) return existing

  const additions = []
  for (const product of products) {
    if (additions.length >= slots) break
    if (have.has(product.id)) continue
    const obs = await latestObservation(product.id)
    if (!obs || !(obs.price > 0)) continue // unpriced catalog rows stay out — nothing invented
    additions.push({
      slug: slugify(product.name),
      product_id: product.id,
      name: product.name,
      brand: product.brand ?? null,
      description:
        product.description ??
        `${product.brand ? `${product.brand} ` : ''}${product.name} — sold and shipped by NovaCart.`,
      price: obs.price,
      currency: obs.currency ?? 'INR',
      availability: obs.availability === 'out_of_stock' ? 'out_of_stock' : 'in_stock',
      image_url: obs.image_url ?? product.image_url ?? null,
      rating: null, // no rating source exists — the store shows none rather than a fake one
      reviews: null,
      edits: [],
      revision: 1,
    })
    have.add(product.id)
  }
  if (additions.length) await supabase.from('store_pages').insert(additions)
  return listStorePages()
}

export async function listStorePages(): Promise<StorePage[]> {
  const { data, error } = await supabase
    .from('store_pages')
    .select('*')
    .order('created_at')
  if (error) throw error
  return (data ?? []) as unknown as StorePage[]
}

export async function getStorePage(slug: string): Promise<StorePage | null> {
  const { data, error } = await supabase
    .from('store_pages')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()
  if (error) {
    if (isMissingRelation(error)) throw new StoreSchemaMissingError()
    throw error
  }
  return (data as unknown as StorePage) ?? null
}

/** Persist an operator edit list and publish it as a new revision. */
export async function applyStoreEdits(slug: string, edits: StoreEdit[]): Promise<StorePage> {
  const page = await getStorePage(slug)
  if (!page) throw new Error(`Unknown store page: ${slug}`)
  const revision = page.revision + 1
  const { data, error } = await supabase
    .from('store_pages')
    .update({ edits, revision, updated_at: new Date().toISOString() })
    .eq('slug', slug)
    .select()
    .single()
  if (error) throw error
  void page
  return data as unknown as StorePage
}

/** Reset a page to its pristine template (clears all operator edits). */
export async function restoreStorePage(slug: string): Promise<StorePage> {
  const page = await getStorePage(slug)
  if (!page) throw new Error(`Unknown store page: ${slug}`)
  const { data, error } = await supabase
    .from('store_pages')
    .update({ edits: [], revision: page.revision + 1, updated_at: new Date().toISOString() })
    .eq('slug', slug)
    .select()
    .single()
  if (error) throw error
  return data as unknown as StorePage
}

/**
 * Safety net for the lab's live-proof window: if a run ended with edits still
 * applied and nobody was around to see the window close (tab closed early),
 * restore any page whose edits are older than the dwell window plus grace.
 * Cheap — one select it already needed, plus rare restores.
 */
export async function sweepStaleEditedPages(dwellMs: number): Promise<string[]> {
  const pages = await listStorePages()
  const stale = pages.filter(
    (p) => p.edits.length > 0 && Date.now() - Date.parse(p.updated_at || p.created_at || '1970-01-01T00:00:00Z') > dwellMs + 60_000
  )
  const restored: string[] = []
  for (const p of stale) {
    try {
      await restoreStorePage(p.slug)
      restored.push(p.slug)
    } catch {
      // next sweep retries
    }
  }
  return restored
}
