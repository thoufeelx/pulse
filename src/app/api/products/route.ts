import { NextRequest, NextResponse } from 'next/server'
import { liveSearchProducts } from '@/lib/brightdata/unlocker'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const query = searchParams.get('q') || ''
  const source = (searchParams.get('source') || 'AMAZON') as 'AMAZON' | 'FLIPKART'

  if (!query.trim()) return NextResponse.json([])

  try {
    const results = await liveSearchProducts(query, source)
    return NextResponse.json(results)
  } catch (error) {
    console.error('[SEARCH API]', error)
    return NextResponse.json({ error: 'Search failed, please try again' }, { status: 502 })
  }
}