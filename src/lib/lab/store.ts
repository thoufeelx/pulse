export interface LabEvent {
  ts: string
  level: 'info' | 'success' | 'warn' | 'error' | 'heal'
  phase: string
  message: string
}

export type LabStatus =
  | 'CAPTURING_BASELINE'
  | 'READY'
  | 'RUNNING'
  | 'HEALING'
  | 'HEALTHY_PASS'
  | 'ANOMALY_DETECTED'
  | 'RECOVERED'
  | 'HEAL_FAILED'
  | 'SESSION_FAILED'

export interface LabBaseline {
  capturedAt: string
  raw: Record<string, unknown>
  normalized: {
    productName?: string
    brand?: string
    price: number
    currency: string
    availability: string
    imageUrl?: string
    productUrl?: string
  }
  durationMs: number
}

export interface LabContract {
  zodFields: string[]
  adapterSourceName: string
  extractionDescription: string
  targetUrl: string
  anomalyRule: string
}

/**
 * Client-stepped healing state. Bright Data keeps the repair job server-side
 * between requests, so a Vercel function only ever performs ONE cheap step per
 * invocation (poll progress / approve at the gate / verify the re-run) and the
 * browser drives the sequence by polling /api/lab/store/heal-step.
 */
export type HealJobPhase = 'triggered' | 'gate_approved' | 'verifying'

export interface HealJob {
  phase: HealJobPhase
  startedAt: string
}

/**
 * Client-stepped provisioning state for the store lab. Creating Bright Data's
 * AI collector can take minutes, so it never happens inside one request: the
 * browser's existing poll loop drives these phases, one cheap step at a time.
 */
export type ProvisionPhase = 'collector' | 'building' | 'baseline'

export interface ProvisionJob {
  phase: ProvisionPhase
  startedAt: string
  /** Collector shell id returned by the trigger step (build not finished). */
  templateId?: string
  lastStep?: string
}

export interface LabSession {
  id: string
  sourceType: 'AMAZON' | 'FLIPKART' | 'WEB'
  /** Store-mode only: which storefront product this session breaks. */
  slug?: string
  label: string
  status: LabStatus
  productionCollectorId: string
  labCollectorId: string | null
  labProvisioning: boolean
  targetUrl: string
  baseline: LabBaseline | null
  contract: LabContract | null
  lastMutation: Record<string, unknown> | null
  mutatedRaw: Record<string, unknown> | null
  validationOutcome: Record<string, unknown> | null
  healingEventId: string | null
  healJob?: HealJob | null
  provisionJob?: ProvisionJob | null
  healedPrice: number | null
  recoveryNote: string | null
  /**
   * Live-proof window: while set, the operator's edits are REALLY served on the
   * storefront so anyone can verify them; when the timestamp passes, the next
   * heal-step tick restores the pristine template automatically.
   */
  restoreAt?: string | null
  events: LabEvent[]
  createdAt: string
}

interface LabStore {
  sessions: Map<string, LabSession>
}

const globalStore = globalThis as unknown as { __pulseLabStore?: LabStore }

function store(): LabStore {
  if (!globalStore.__pulseLabStore) {
    globalStore.__pulseLabStore = { sessions: new Map() }
  }
  return globalStore.__pulseLabStore
}

const SESSION_TTL_MS = 2 * 60 * 60 * 1000

function prune() {
  const now = Date.now()
  Array.from(store().sessions.entries()).forEach(([id, s]) => {
    if (now - Date.parse(s.createdAt) > SESSION_TTL_MS) store().sessions.delete(id)
  })
}

export function createSession(sourceType: LabSession['sourceType']): LabSession {
  prune()
  const session: LabSession = {
    id: `lab_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
    sourceType,
    label: `RESILIENCE-LAB · ${sourceType}`,
    status: 'CAPTURING_BASELINE',
    productionCollectorId: '',
    labCollectorId: null,
    labProvisioning: false,
    targetUrl: '',
    baseline: null,
    contract: null,
    lastMutation: null,
    mutatedRaw: null,
    validationOutcome: null,
    healingEventId: null,
    healedPrice: null,
    recoveryNote: null,
    events: [],
    createdAt: new Date().toISOString(),
  }
  store().sessions.set(session.id, session)
  return session
}

export function getSession(id: string): LabSession | undefined {
  return store().sessions.get(id)
}

export function updateSession(id: string, patch: Partial<LabSession>): LabSession | undefined {
  const s = store().sessions.get(id)
  if (!s) return undefined
  Object.assign(s, patch)
  return s
}

export function addEvent(id: string, level: LabEvent['level'], phase: string, message: string): void {
  const s = store().sessions.get(id)
  if (!s) return
  s.events.push({ ts: new Date().toISOString(), level, phase, message })
}
