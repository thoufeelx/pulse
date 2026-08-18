import { NextRequest, NextResponse } from 'next/server'
import { searchProducts } from '@/lib/products/catalog'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const query = searchParams.get('q') || ''
  const results = await searchProducts(query)
  return NextResponse.json(results)
}