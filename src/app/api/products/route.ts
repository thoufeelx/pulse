import { NextRequest, NextResponse } from 'next/server'
import { googleSearchProducts } from '@/lib/brightdata/google-search'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const query = searchParams.get('q') || ''

  if (!query.trim()) return NextResponse.json([])

  try {
    const results = await googleSearchProducts(query)
    return NextResponse.json(results)
  } catch (error) {
    console.error('[SEARCH API]', error)
    return NextResponse.json({ error: 'Search failed, please try again' }, { status: 502 })
  }
}