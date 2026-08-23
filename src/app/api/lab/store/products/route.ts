import { NextResponse } from 'next/server'
import { seedStoreFromCatalog, sweepStaleEditedPages } from '@/lib/store/service'

export const dynamic = 'force-dynamic'

// Keep in sync with RESTORE_DWELL_MS in lab/store-pipeline (server-only module).
const RESTORE_DWELL_MS = 90 * 1000

export async function GET() {
  try {
    // Safety net: restore edits left behind by a proof window nobody watched.
    void sweepStaleEditedPages(RESTORE_DWELL_MS).catch(() => {})
    const pages = await seedStoreFromCatalog(3)
    return NextResponse.json({ pages })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load PULSE Mart catalog'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
