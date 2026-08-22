import { NextRequest, NextResponse } from 'next/server'
import { injectStoreEdits } from '@/lib/lab/store-pipeline'
import type { StoreEdit, StoreField } from '@/lib/store/types'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const FIELDS: StoreField[] = ['name', 'price', 'availability']
const KINDS = ['VALUE_CHANGE', 'CLASS_RENAME', 'REMOVE_NODE'] as const

function parseEdits(raw: unknown): StoreEdit[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 6) return null
  const out: StoreEdit[] = []
  for (const item of raw) {
    if (!item || !FIELDS.includes(item.field) || !KINDS.includes(item.kind)) return null
    const edit: StoreEdit = { field: item.field, kind: item.kind }
    if (item.kind === 'VALUE_CHANGE') {
      const to = String(item.to ?? '').trim()
      if (!to) return null
      if (item.field === 'price') {
        const n = Number(to.replace(/[^\d.]/g, ''))
        if (!Number.isFinite(n) || n <= 0) return null // prices are numbers; blanking price is REMOVE_NODE
      }
      edit.to = to
    } else if (item.kind === 'CLASS_RENAME') {
      const to = String(item.to ?? '').trim()
      if (!to) return null
      edit.to = to
    }
    out.push(edit)
  }
  return out
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const sessionId = body?.sessionId
    const edits = parseEdits(body?.edits)
    if (typeof sessionId !== 'string' || !sessionId) {
      return NextResponse.json({ error: 'sessionId is required' }, { status: 400 })
    }
    if (!edits) {
      return NextResponse.json(
        { error: 'edits must be 1–6 of {field: name|price|availability, kind: VALUE_CHANGE|CLASS_RENAME|REMOVE_NODE, to}' },
        { status: 400 }
      )
    }
    const session = await injectStoreEdits(sessionId, edits)
    return NextResponse.json(session)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Inject failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
