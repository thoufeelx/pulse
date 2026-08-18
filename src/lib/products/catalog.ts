import { supabase } from '@/lib/db/supabase'

export async function searchProducts(query: string) {
  if (!query.trim()) return getFeaturedProducts()

  const { data } = await supabase
    .from('products')
    .select('*, product_variants(*)')
    .or(`name.ilike.%${query}%,brand.ilike.%${query}%,model.ilike.%${query}%`)
    .limit(10)

  return (data || []).map(p => ({
    id: p.id, name: p.name, brand: p.brand, model: p.model,
    image_url: p.image_url, variantCount: p.product_variants?.length || 0,
    variants: p.product_variants || [],
  }))
}

export async function getFeaturedProducts() {
  const { data } = await supabase
    .from('products')
    .select('*, product_variants(*)')
    .order('created_at', { ascending: false })
    .limit(6)

  return (data || []).map(p => ({
    id: p.id, name: p.name, brand: p.brand, model: p.model,
    image_url: p.image_url, variantCount: p.product_variants?.length || 0,
    variants: p.product_variants || [],
  }))
}

export async function getProductWithVariants(productId: string) {
  const { data } = await supabase
    .from('products')
    .select('*, product_variants(*)')
    .eq('id', productId)
    .single()

  return data
}

export const COUNTRIES = [
  { code: 'IN', name: 'India', currency: 'INR' },
  { code: 'US', name: 'United States', currency: 'USD' },
  { code: 'AE', name: 'UAE', currency: 'AED' },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP' },
]

export const SOURCE_OPTIONS = [
  { type: 'AMAZON' as const, name: 'Amazon', description: 'Amazon marketplace', countries: ['IN', 'US', 'AE', 'GB'] },
  { type: 'FLIPKART' as const, name: 'Flipkart', description: 'Flipkart marketplace', countries: ['IN'] },
]