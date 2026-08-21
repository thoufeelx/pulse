import { NextRequest, NextResponse } from 'next/server'
import { getSession, addEvent } from '@/lib/lab/store'
import { runLabTest } from '@/lib/lab/pipeline'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

const RUNNABLE = new Set(['READY', 'HEALTHY_PASS', 'ANOMALY_DETECTED', 'RECOVERED', 'HEAL_FAILED'])

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const session = getSession(body?.sessionId ?? '')
    if (!session) return NextResponse.json({ error: 'Session not found or expired — start a new one' }, { status: 404 })

    if (session.status === 'CAPTURING_BASELINE') {
      return NextResponse.json({ error: 'Baseline still being captured' }, { status: 409 })
    }
    if (!RUNNABLE.has(session.status)) {
      return NextResponse.json({ error: `Session busy (${session.status})` }, { status: 409 })
    }

    const mutation = body?.mutation
    const validTypes = ['REMOVE_FIELD', 'RENAME_FIELD', 'CHANGE_VALUE']
    if (!mutation || !validTypes.includes(mutation.type) || typeof mutation.field !== 'string') {
      return NextResponse.json({ error: `mutation must be one of ${validTypes.join(', ')} with a field` }, { status: 400 })
    }
    if (mutation.type === 'CHANGE_VALUE' && !Number.isFinite(Number(mutation.value))) {
      return NextResponse.json({ error: 'CHANGE_VALUE requires numeric value' }, { status: 400 })
    }

    addEvent(session.id, 'info', 'RUN', `Test initiated by operator — ${mutation.type} on "${mutation.field}"`)
    await runLabTest(session, {
      type: mutation.type,
      field: mutation.field,
      value: mutation.value !== undefined ? Number(mutation.value) : undefined,
    })

    return NextResponse.json(getSession(session.id))
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Run failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
