import { NextResponse } from 'next/server'
import { seedStoreFromCatalog } from '@/lib/store/service'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const pages = await seedStoreFromCatalog(3)
    return NextResponse.json({ pages })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load PULSE Mart catalog'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
