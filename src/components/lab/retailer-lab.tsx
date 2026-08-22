'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { LabSession } from '@/lib/lab/store'
import { listRawFields } from '@/lib/lab/mutations'
import PulseLine from '@/components/pulse/pulse-line'

const ACTIVE_STATUSES = new Set(['CAPTURING_BASELINE', 'RUNNING', 'HEALING'])

type MutationType = 'REMOVE_FIELD' | 'RENAME_FIELD' | 'CHANGE_VALUE'

interface PendingEdit {
  type: MutationType
  field: string
  value?: number
}

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  CAPTURING_BASELINE: { label: 'CAPTURING BASELINE', color: '#ffb84d', bg: 'rgba(255,184,77,0.12)' },
  READY: { label: 'ARMED · BASELINE VERIFIED', color: '#7dd3a8', bg: 'rgba(125,211,168,0.1)' },
  RUNNING: { label: 'TEST RUNNING', color: '#ffb84d', bg: 'rgba(255,184,77,0.12)' },
  HEALING: { label: 'HEALING REQUIRED → BRIGHT DATA REPAIRING', color: '#ffb84d', bg: 'rgba(255,184,77,0.14)' },
  HEALTHY_PASS: { label: 'VALIDATION PASSED · LEGITIMATE CHANGE', color: '#7dd3a8', bg: 'rgba(125,211,168,0.1)' },
  ANOMALY_DETECTED: { label: 'ANOMALY FLAGGED · DEGRADED', color: '#ffb84d', bg: 'rgba(255,184,77,0.14)' },
  RECOVERED: { label: 'RECOVERED · SOURCE RESTORED', color: '#2ee56b', bg: 'rgba(46,229,107,0.12)' },
  HEAL_FAILED: { label: 'HEALING FAILED', color: '#ff3b3b', bg: 'rgba(255,59,59,0.16)' },
  SESSION_FAILED: { label: 'SESSION FAILED', color: '#ff3b3b', bg: 'rgba(255,59,59,0.16)' },
}

const LEVEL_COLOR: Record<string, string> = {
  info: 'rgba(255,255,255,0.55)',
  success: '#7dd3a8',
  warn: '#ffb84d',
  error: '#ff5c5c',
  heal: '#2ee56b',
}

const RAIL_STAGES = ['BASELINE', 'MUTATION', 'EXTRACT', 'VALIDATE', 'HEAL', 'RE-RUN', 'VERIFY', 'RESULT'] as const

function railIndex(status?: string, events?: { phase: string }[]): number {
  if (!status) return -1
  const lastPhase = events && events.length > 0 ? events[events.length - 1].phase : ''
  switch (status) {
    case 'CAPTURING_BASELINE': case 'READY': return 0
    case 'RUNNING':
      if (lastPhase === 'MUTATION') return 1
      if (lastPhase === 'EXTRACT') return 2
      if (lastPhase === 'VALIDATE' || lastPhase === 'ANOMALY') return 3
      if (lastPhase === 'HEALING') return 4
      return 1
    case 'HEALING': return 4
    case 'ANOMALY_DETECTED': return 3
    case 'RECOVERED': case 'HEALTHY_PASS': return 7
    default: return 7
  }
}

const FIELD_PRIORITY = ['price', 'current_price', 'offer_price', 'product_name', 'title', 'name', 'availability', 'availability_status']

function orderedFields(raw: Record<string, unknown> | null | undefined): string[] {
  if (!raw) return []
  const keys = listRawFields(raw)
  const priority = keys.filter((k) => FIELD_PRIORITY.includes(k)).sort((a, b) => FIELD_PRIORITY.indexOf(a) - FIELD_PRIORITY.indexOf(b))
  const rest = keys.filter((k) => !FIELD_PRIORITY.includes(k)).sort()
  return [...priority, ...rest].slice(0, 8)
}

function formatRawValue(v: unknown): { text: string; kind: 'price' | 'text' } {
  if (v === null || v === undefined) return { text: '—', kind: 'text' }
  if (typeof v === 'boolean') return { text: v ? 'TRUE' : 'FALSE', kind: 'text' }
  if (typeof v === 'number') return { text: `₹${v.toLocaleString('en-IN')}`, kind: 'price' }
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>
    if (typeof o.value === 'number') return { text: `₹${o.value.toLocaleString('en-IN')}${typeof o.currency === 'string' ? ` ${o.currency}` : ''}`, kind: 'price' }
    return { text: '{…}', kind: 'text' }
  }
  const s = String(v)
  if (/^https?:\/\//.test(s)) return { text: s.length > 34 ? `${s.slice(0, 34)}…` : s, kind: 'text' }
  return { text: s.length > 44 ? `${s.slice(0, 44)}…` : s, kind: /^\d+(\.\d+)?$/.test(s.replace(/,/g, '')) ? 'price' : 'text' }
}

interface Verdict {
  tone: 'trusted' | 'distrusted' | 'recovered' | 'failed'
  title: string
  lines: string[]
}

function healerVerdict(session: LabSession): Verdict | null {
  const baselinePrice = session.baseline?.normalized.price ?? null
  switch (session.status) {
    case 'HEALTHY_PASS': {
      const changed = session.lastMutation?.type === 'CHANGE_VALUE' ? Number(session.lastMutation.value) : null
      const delta = changed !== null && baselinePrice ? (((changed - baselinePrice) / baselinePrice) * 100).toFixed(1) : null
      return {
        tone: 'trusted',
        title: 'HEALER VERDICT — TRUSTED',
        lines: [
          delta !== null
            ? `₹${changed?.toLocaleString('en-IN')} is ${delta}% from verified baseline ₹${baselinePrice?.toLocaleString('en-IN')} — inside the plausibility band.`
            : 'Output passed schema + anomaly checks.',
          'Observation persisted as VERIFIED. Legitimate site changes are accepted automatically.',
        ],
      }
    }
    case 'ANOMALY_DETECTED': {
      const changed = session.lastMutation?.type === 'CHANGE_VALUE' ? Number(session.lastMutation.value) : null
      const ratio = changed !== null && baselinePrice ? (changed / baselinePrice).toFixed(1) : null
      return {
        tone: 'distrusted',
        title: 'HEALER VERDICT — DISTRUSTED',
        lines: [
          ratio !== null && baselinePrice
            ? `₹${changed?.toLocaleString('en-IN')} is ${ratio}× the verified baseline ₹${baselinePrice?.toLocaleString('en-IN')} — outside the trust band (>200% change ⇒ UNVERIFIED).`
            : session.contract?.anomalyRule ?? 'Change flagged by the anomaly detector.',
          'PULSE refuses to blindly trust it — source marked DEGRADED, no verified price published.',
        ],
      }
    }
    case 'RECOVERED':
      return {
        tone: 'recovered',
        title: 'HEALER VERDICT — RE-VERIFIED',
        lines: [
          session.recoveryNote ??
            (session.healedPrice !== null && baselinePrice
              ? `Repaired collector re-ran the live page → ₹${session.healedPrice.toLocaleString('en-IN')} re-entered the trust band around baseline ₹${baselinePrice.toLocaleString('en-IN')}.`
              : 'Repaired output re-validated against the same schema.'),
          'Only after this re-verification does PULSE publish the price again.',
        ],
      }
    case 'HEAL_FAILED':
      return {
        tone: 'failed',
        title: 'HEALER VERDICT — NOT RECOVERED',
        lines: ['Healing could not restore a valid extraction on this run.', 'Full trace persisted in healing_events — visible in the Observatory.'],
      }
    default:
      return null
  }
}

const CSS = `
.lab-root{min-height:100vh;background:#050607;color:#fff;font-family:var(--font-inter),'Inter',sans-serif;padding:clamp(20px,2vw,40px) clamp(24px,4vw,72px);position:relative;}
.lab-bg{position:fixed;inset:0;pointer-events:none;z-index:0;background:
  radial-gradient(ellipse 85% 50% at 50% -12%, rgba(255,59,59,0.1), transparent 62%),
  radial-gradient(ellipse 60% 40% at 92% 112%, rgba(255,59,59,0.06), transparent 60%),
  repeating-linear-gradient(0deg, rgba(255,59,59,0.028) 0 1px, transparent 1px 3px),
  linear-gradient(180deg, rgba(255,59,59,0.02), transparent 30%),
  #070304;}
.lab-root>*{position:relative;z-index:1;}
.lab-top{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:clamp(18px,2vw,30px);flex-wrap:wrap;}
.lab-brand{display:flex;align-items:center;gap:10px;cursor:pointer;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:18px;}
.lab-brand .mark{width:26px;height:26px;border:1.5px solid #fff;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:11px;}
.lab-brand .dna{color:rgba(255,255,255,0.5);font-weight:500;margin-left:-4px;}
.lab-links{display:flex;gap:22px;font-size:13.5px;color:rgba(255,255,255,0.65);}
.lab-links span{cursor:pointer;transition:color .25s;}
.lab-links span:hover{color:#ff3b3b;}
.boundary-chip{display:inline-flex;align-items:center;gap:8px;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;letter-spacing:1px;color:#7dd3a8;border:1px solid rgba(125,211,168,0.35);background:rgba(125,211,168,0.07);border-radius:999px;padding:6px 14px;}
.boundary-chip .lock{font-size:11px;}
.lab-head{margin-bottom:clamp(18px,2vw,28px);}
.lab-eyebrow{display:inline-block;font-size:10.5px;letter-spacing:3.5px;color:#ff3b3b;border-top:1px solid #ff3b3b;border-bottom:1px solid #ff3b3b;padding:5px 0;margin-bottom:14px;}
.lab-title{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(34px,4.2vw,64px);line-height:1.02;letter-spacing:-0.02em;text-transform:uppercase;}
.lab-sub{font-size:clamp(13px,1vw,15.5px);color:rgba(255,255,255,0.6);max-width:72ch;line-height:1.6;margin-top:10px;}
.lab-sub b{color:#fff;font-weight:600;}
.lab-controls{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:clamp(18px,2vw,28px);}
.seg{display:flex;border:1px solid rgba(255,255,255,0.14);border-radius:999px;overflow:hidden;background:rgba(5,6,7,0.6);}
.seg button{background:transparent;border:none;color:rgba(255,255,255,0.6);font-family:inherit;font-size:13px;font-weight:600;padding:9px 20px;cursor:pointer;transition:all .25s;}
.seg button.on{background:#ff3b3b;color:#fff;}
.lab-start{background:#fff;color:#0a0a0a;border:none;border-radius:999px;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:600;font-size:13.5px;padding:10px 24px;cursor:pointer;display:inline-flex;align-items:center;gap:8px;transition:all .3s;}
.lab-start:hover:not(:disabled){background:#ff3b3b;color:#fff;box-shadow:0 0 24px rgba(255,59,59,0.45);}
.lab-start:disabled{opacity:.35;cursor:not-allowed;}
.lab-note{font-size:12px;color:rgba(255,255,255,0.45);max-width:52ch;line-height:1.5;}

/* MONITOR CARD */
.monitor-card{display:grid;grid-template-columns:minmax(220px,1.4fr) auto auto auto;gap:clamp(18px,2.4vw,44px);align-items:center;background:rgba(11,13,14,0.82);border:1px solid rgba(255,255,255,0.1);border-radius:18px;padding:clamp(18px,1.8vw,28px) clamp(20px,2.2vw,36px);margin-bottom:clamp(16px,1.8vw,24px);backdrop-filter:blur(10px);}
.mc-name{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:600;font-size:clamp(15px,1.25vw,19px);line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
.mc-inj-tag{display:inline-flex;align-items:center;margin-left:10px;vertical-align:middle;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:9px;font-weight:700;letter-spacing:1.2px;color:#ffd58a;border:1px solid rgba(255,184,77,0.45);background:rgba(255,184,77,0.08);border-radius:999px;padding:2px 8px;}
.mc-price.mc-broken .mc-broken-price{color:#ff6b6b;text-decoration:line-through;text-decoration-thickness:2px;}
.mc-price.mc-broken{color:#ff6b6b;}
.mc-price{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(30px,3vw,48px);letter-spacing:-1px;white-space:nowrap;}
.mc-price small{font-size:.38em;font-weight:400;color:rgba(255,255,255,0.55);letter-spacing:0;}
.mc-status{display:inline-flex;align-items:center;gap:8px;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:12px;font-weight:700;letter-spacing:1.5px;}
.mc-status .dot{width:9px;height:9px;border-radius:50%;background:currentColor;box-shadow:0 0 12px currentColor;}
.mc-status.pulse .dot{animation:pulse-dot 1.4s ease-in-out infinite;}
@keyframes pulse-dot{0%,100%{opacity:1;}50%{opacity:.25;}}
.mc-meta-wrap{display:flex;flex-direction:column;align-items:flex-end;gap:6px;}
.mc-meta{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11px;color:rgba(255,255,255,0.5);line-height:1.9;text-align:right;}
@media (max-width:1000px){.monitor-card{grid-template-columns:1fr 1fr;}}

/* PHASE RAIL */
.rail{display:flex;align-items:center;gap:clamp(8px,1vw,18px);flex-wrap:wrap;background:rgba(11,13,14,0.72);border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:14px 20px;margin-bottom:clamp(16px,1.8vw,24px);}
.rail-stage{display:flex;align-items:center;gap:7px;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;font-weight:700;letter-spacing:1.4px;color:rgba(255,255,255,0.28);transition:color .3s;}
.rail-dot{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,0.16);transition:all .3s;}
.rail-stage.done{color:rgba(125,211,168,0.85);}
.rail-stage.done .rail-dot{background:#2ee56b;box-shadow:0 0 10px rgba(46,229,107,0.55);}
.rail-stage.now{color:#fff;}
.rail-stage.now .rail-dot{background:#2ee56b;box-shadow:0 0 14px #2ee56b;animation:pulse-dot 1.3s ease-in-out infinite;}
.rail-sep{flex:none;width:14px;height:1px;background:rgba(255,255,255,0.12);}

/* HEALER VERDICT */
.verdict{border-radius:14px;padding:15px 20px;margin-bottom:clamp(16px,1.8vw,24px);animation:ev-in .45s ease;}
.verdict.tone-trusted,.verdict.tone-recovered{border:1px solid rgba(46,229,107,0.45);background:rgba(46,229,107,0.07);}
.verdict.tone-distrusted{border:1px solid rgba(255,184,77,0.5);background:rgba(255,184,77,0.07);}
.verdict.tone-failed{border:1px solid rgba(255,59,59,0.5);background:rgba(255,59,59,0.08);}
.verdict-title{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:13.5px;letter-spacing:1.2px;margin-bottom:7px;display:flex;align-items:center;gap:9px;}
.verdict.tone-trusted .verdict-title,.verdict.tone-recovered .verdict-title{color:#2ee56b;}
.verdict.tone-distrusted .verdict-title{color:#ffb84d;}
.verdict.tone-failed .verdict-title{color:#ff5c5c;}
.verdict-line{font-size:12.5px;line-height:1.65;color:rgba(235,238,232,0.78);}

/* EXTRACTION CONSOLE */
.console-grid{display:grid;grid-template-columns:minmax(340px,1.05fr) minmax(320px,1fr);gap:clamp(14px,1.4vw,22px);align-items:start;margin-bottom:clamp(16px,1.8vw,24px);}
@media (max-width:1100px){.console-grid{grid-template-columns:1fr;}}
.panel{background:rgba(11,13,14,0.85);border:1px solid rgba(255,255,255,0.09);border-radius:16px;padding:clamp(16px,1.4vw,24px);min-height:420px;display:flex;flex-direction:column;backdrop-filter:blur(10px);}
.panel-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;}
.panel-tag{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;font-weight:700;letter-spacing:1.5px;color:rgba(255,255,255,0.45);}
.locked-tag{display:inline-flex;align-items:center;gap:6px;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:9.5px;font-weight:700;letter-spacing:1.5px;color:#7dd3a8;border:1px solid rgba(125,211,168,0.35);border-radius:6px;padding:3px 8px;}
.panel-live{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;letter-spacing:1px;color:#7dd3a8;display:flex;align-items:center;gap:6px;}
.panel-live::before{content:"";width:7px;height:7px;border-radius:50%;background:#7dd3a8;animation:pulse-dot 1.6s ease-in-out infinite;}

/* LIVE EXTRACTION VIEW */
.ex-card{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;background:#07090a;border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:16px 18px;}
.ex-head{display:flex;align-items:center;justify-content:space-between;font-size:10px;font-weight:700;letter-spacing:2px;color:rgba(255,255,255,0.42);margin-bottom:12px;}
.ex-state{display:inline-flex;align-items:center;gap:7px;}
.ex-state .dot{width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 10px currentColor;}
.ex-state.ok{color:#2ee56b;}
.ex-state.scan{color:#ffb84d;}
.ex-state.bad{color:#ff5c5c;}
.ex-state.scan .dot{animation:pulse-dot 1s ease-in-out infinite;}
.ex-row{display:flex;justify-content:space-between;align-items:baseline;gap:14px;padding:8px 0 8px 12px;border-left:2px solid rgba(255,255,255,0.1);margin:5px 0;transition:border-color .3s, background .3s;}
.ex-row .ex-k{font-size:10px;letter-spacing:1.2px;color:rgba(255,255,255,0.4);text-transform:uppercase;flex:none;}
.ex-row .ex-v{font-size:12.5px;color:rgba(235,238,232,0.85);word-break:break-all;text-align:right;}
.ex-row .ex-v.price{color:#e8eae6;}
.ex-row.ok{border-left-color:rgba(46,229,107,0.5);}
.ex-row.killed{border-left-color:rgba(255,59,59,0.6);background:rgba(255,59,59,0.05);}
.ex-row.killed .ex-v{color:#ff8585;font-weight:700;}
.ex-row.edited{border-left-color:rgba(255,184,77,0.6);background:rgba(255,184,77,0.05);}
.ex-row.edited .ex-v{color:#ffd58a;}
.ex-old{text-decoration:line-through;opacity:.45;margin-right:8px;font-weight:400;}
.ex-foot{margin-top:12px;padding-top:10px;border-top:1px dashed rgba(255,255,255,0.1);font-size:10px;letter-spacing:1px;color:rgba(255,255,255,0.38);line-height:1.9;}
.scanning-line{padding:9px 0 9px 12px;border-left:2px solid rgba(255,184,77,0.5);margin:5px 0;font-size:12px;color:#ffd58a;animation:pulse-dot 1.2s ease-in-out infinite;}

/* EDIT & RUN */
.field-label{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;letter-spacing:1.5px;color:rgba(255,255,255,0.45);text-transform:uppercase;margin-bottom:8px;}
.presets{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
.preset{background:#0e1512;border:1px solid rgba(125,211,168,0.3);border-radius:9px;color:#a9dcc0;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;padding:10px 8px;cursor:pointer;transition:all .25s;text-align:left;line-height:1.5;}
.preset:hover:not(:disabled){background:rgba(125,211,168,0.12);}
.preset.danger{background:#160d0d;border-color:rgba(255,59,59,0.35);color:#ffb3b3;}
.preset.danger:hover:not(:disabled){background:rgba(255,59,59,0.12);}
.preset small{display:block;color:rgba(255,255,255,0.42);font-size:9.5px;margin-top:3px;}
.fx-list{display:flex;flex-direction:column;gap:6px;margin-top:4px;}
.fx-row{display:grid;grid-template-columns:minmax(90px,130px) auto minmax(0,1fr) auto;gap:8px;align-items:center;background:#0b0e0f;border:1px solid rgba(255,255,255,0.08);border-radius:9px;padding:7px 10px;transition:border-color .25s, background .25s;}
.fx-row.pending{border-color:rgba(255,59,59,0.55);background:rgba(255,59,59,0.08);}
.fx-eq{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:12px;color:rgba(255,255,255,0.28);}
.fx-key{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11px;letter-spacing:0.5px;color:#a9dcc0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.fx-val{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11.5px;color:rgba(235,238,232,0.8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.fx-btns{display:flex;gap:5px;}
.fx-btn{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:9px;font-weight:700;letter-spacing:.8px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.14);border-radius:6px;color:rgba(255,255,255,0.62);padding:4px 7px;cursor:pointer;transition:all .2s;}
.fx-btn:hover:not(:disabled){border-color:rgba(255,59,59,0.6);color:#fff;}
.fx-btn.sel{border-color:#ff3b3b;background:rgba(255,59,59,0.15);color:#fff;}
.fx-btn:disabled{opacity:.3;cursor:not-allowed;}
.fx-value-input{width:110px;background:#101315;border:1px solid rgba(255,59,59,0.45);border-radius:7px;color:#fff;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:12px;padding:6px 9px;outline:none;}
.pending-desc{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11px;color:#ffb84d;background:rgba(255,184,77,0.07);border:1px dashed rgba(255,184,77,0.4);border-radius:8px;padding:9px 12px;margin-top:10px;line-height:1.6;}
.run-btn{margin-top:12px;background:#ff3b3b;color:#fff;border:none;border-radius:999px;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:14px;letter-spacing:.5px;padding:13px 20px;cursor:pointer;transition:all .3s;text-transform:uppercase;width:100%;}
.run-btn:hover:not(:disabled){box-shadow:0 0 30px rgba(255,59,59,0.5);transform:translateY(-1px);}
.run-btn:disabled{opacity:.35;cursor:not-allowed;transform:none;box-shadow:none;}
.empty{color:rgba(255,255,255,0.35);font-size:13px;line-height:1.7;padding:30px 8px;text-align:center;}
.err-line{color:#ff6b6b;font-size:13px;background:rgba(255,59,59,0.08);border:1px solid rgba(255,59,59,0.3);border-radius:9px;padding:10px 14px;margin-top:12px;}

/* LOWER GRID */
.lab-grid{display:grid;grid-template-columns:minmax(320px,1fr) minmax(360px,1.15fr);gap:clamp(14px,1.4vw,22px);align-items:start;}
@media (max-width:1100px){.lab-grid{grid-template-columns:1fr;}}
.code-block{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11.5px;line-height:1.9;background:#07090a;border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:14px 16px;color:rgba(235,238,232,0.82);white-space:pre-wrap;word-break:break-word;}
.code-block .c-key{color:#ff8f8f;}
.code-block .c-str{color:#a8d5b8;}
.code-block .c-dim{color:rgba(255,255,255,0.38);}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;}
.chip{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;color:#cfd3cc;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);border-radius:6px;padding:3px 8px;}
.healed-card{margin-top:auto;border:1px solid rgba(46,229,107,0.45);background:rgba(46,229,107,0.08);border-radius:12px;padding:16px 18px;animation:ev-in .5s ease;}
.healed-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;}
.healed-title{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:14px;letter-spacing:1px;color:#2ee56b;display:flex;align-items:center;gap:8px;}
.status-banner{border-radius:12px;padding:14px 18px;margin-bottom:16px;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:14px;letter-spacing:.5px;text-transform:uppercase;display:flex;align-items:center;gap:10px;}
.trace{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:9px;max-height:560px;padding-right:6px;}
.ev{display:flex;gap:10px;font-size:12.5px;line-height:1.5;animation:ev-in .3s ease;}
@keyframes ev-in{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:none;}}
.ev-ts{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;color:rgba(255,255,255,0.32);white-space:nowrap;padding-top:2px;}
.ev-phase{flex:none;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:9.5px;font-weight:700;letter-spacing:1px;border:1px solid currentColor;border-radius:5px;padding:2px 6px;height:fit-content;margin-top:1px;}
.ev-msg{color:rgba(235,238,232,0.85);word-break:break-word;}
.kv-v{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:12.5px;color:#e8eae6;word-break:break-all;line-height:1.5;}
`

export function RetailerLab() {
  const [sourceType, setSourceType] = useState<'AMAZON' | 'FLIPKART' | 'WEB'>('AMAZON')
  const [session, setSession] = useState<LabSession | null>(null)
  const [starting, setStarting] = useState(false)
  const [runningTest, setRunningTest] = useState(false)
  const [pending, setPending] = useState<PendingEdit | null>(null)
  const [valueInput, setValueInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const traceRef = useRef<HTMLDivElement>(null)

  const poll = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/lab/session?id=${id}`, { cache: 'no-store' })
      if (!res.ok) return
      const data: LabSession = await res.json()
      setSession(data)
    } catch {}
  }, [])

  useEffect(() => {
    if (!session || !ACTIVE_STATUSES.has(session.status)) return
    const t = setInterval(() => poll(session.id), 1500)
    return () => clearInterval(t)
  }, [session?.id, session?.status, poll])

  useEffect(() => {
    if (traceRef.current) traceRef.current.scrollTop = traceRef.current.scrollHeight
  }, [session?.events.length])

  const startSession = async () => {
    setStarting(true)
    setError(null)
    setSession(null)
    setPending(null)
    setValueInput('')
    try {
      const res = await fetch('/api/lab/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceType }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to start session')
      setSession(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setStarting(false)
    }
  }

  const runTest = async (mutation?: PendingEdit) => {
    if (!session) return
    const m = mutation ?? pending
    if (!m) return
    setRunningTest(true)
    setError(null)
    try {
      const res = await fetch('/api/lab/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: session.id,
          mutation: { type: m.type, field: m.field, value: m.type === 'CHANGE_VALUE' ? Number(m.value) : undefined },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Run failed')
      setSession(data)
      setPending(null)
      setValueInput('')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setRunningTest(false)
    }
  }

  const baseline = session?.baseline ?? null
  const busy = starting || runningTest || (!!session && ACTIVE_STATUSES.has(session.status))
  const statusMeta = session ? STATUS_META[session.status] : null
  const fields = orderedFields(baseline?.raw)
  const rail = railIndex(session?.status, session?.events)
  const verdict = session ? healerVerdict(session) : null

  const monitorStatus = (() => {
    if (!session || !baseline) return null
    switch (session.status) {
      case 'READY': case 'RUNNING': return { label: '● HEALTHY', cls: '', color: '#7dd3a8' }
      case 'CAPTURING_BASELINE': return { label: '● VERIFYING…', cls: 'pulse', color: '#ffb84d' }
      case 'HEALTHY_PASS': return { label: '● VERIFIED', cls: '', color: '#7dd3a8' }
      case 'ANOMALY_DETECTED': return { label: '● DEGRADED', cls: 'pulse', color: '#ffb84d' }
      case 'HEALING': return { label: '● HEALING', cls: 'pulse', color: '#ffb84d' }
      case 'RECOVERED': return { label: '● RECOVERED', cls: '', color: '#2ee56b' }
      default: return { label: '● FAILED', cls: '', color: '#ff3b3b' }
    }
  })()

  const legitDropValue = baseline ? Math.round((baseline.normalized.price * 0.94) / 10) * 10 : 0

  // Live card state: mirrors the injected edit while a test runs, then the
  // verified truth. Broken edits show exactly what the pipeline sees.
  const card = (() => {
    if (!session || !baseline) {
      return { name: baseline?.normalized.productName ?? '', price: baseline?.normalized.price ?? null, currency: baseline?.normalized.currency ?? '', injected: false, broken: false }
    }
    if (session.mutatedRaw && ['RUNNING', 'HEALING'].includes(session.status)) {
      const raw = session.mutatedRaw as Record<string, unknown>
      const p: unknown = raw.price
      const pv = p && typeof p === 'object' ? (p as Record<string, unknown>).value : p
      const ok = typeof pv === 'number' && pv > 0
      return {
        name: typeof raw.product_name === 'string' ? raw.product_name : baseline.normalized.productName,
        price: ok ? pv : baseline.normalized.price,
        currency: baseline.normalized.currency,
        injected: true,
        broken: !ok,
      }
    }
    if (session.status === 'RECOVERED' && session.healedPrice != null) {
      return { name: baseline.normalized.productName, price: session.healedPrice, currency: baseline.normalized.currency, injected: false, broken: false }
    }
    return { name: baseline.normalized.productName, price: baseline.normalized.price, currency: baseline.normalized.currency, injected: false, broken: false }
  })()

  const setEdit = (p: PendingEdit) => {
    if (busy) return
    setPending(p)
    setValueInput(p.type === 'CHANGE_VALUE' && p.value !== undefined ? String(p.value) : '')
  }

  const applyValue = (field: string) => {
    const n = Number(valueInput)
    if (!Number.isFinite(n) || n <= 0) return
    setEdit({ type: 'CHANGE_VALUE', field, value: n })
  }

  // ---- LIVE EXTRACTION stage view ----
  const extractionStage = (() => {
    if (!session) return 'idle' as const
    if (session.status === 'CAPTURING_BASELINE') return 'scanning' as const
    if (session.status === 'RECOVERED') return 'healed' as const
    if (session.mutatedRaw && ['RUNNING', 'HEALING', 'HEALTHY_PASS', 'ANOMALY_DETECTED', 'HEAL_FAILED'].includes(session.status)) return 'mutated' as const
    if (baseline) return 'baseline' as const
    return 'idle' as const
  })()

  const diffRows = (() => {
    if (!session?.mutatedRaw || !baseline) return []
    const before = baseline.raw
    const after = session.mutatedRaw
    const keys = Array.from(new Set([...orderedFields(before), ...Object.keys(after).filter((k) => k.endsWith('__renamed'))]))
    return keys.map((k) => {
      const renamedFrom = k.endsWith('__renamed') ? k.replace('__renamed', '') : null
      if (renamedFrom && !(renamedFrom in after)) {
        return { key: renamedFrom, mode: 'renamed' as const, afterKey: k }
      }
      if (!(k in after)) return { key: k, mode: 'killed' as const, afterKey: null }
      const bv = JSON.stringify(before[k])
      const av = JSON.stringify(after[k])
      if (bv !== av) return { key: k, mode: 'edited' as const, afterKey: k }
      return { key: k, mode: 'same' as const, afterKey: k }
    })
  })()

  const pendingDesc = pending
    ? pending.type === 'REMOVE_FIELD'
      ? `INJECTED EDIT → "${pending.field}" will be missing from collector output (selector dies)`
      : pending.type === 'RENAME_FIELD'
        ? `INJECTED EDIT → "${pending.field}" renamed to "${pending.field}__renamed" (markup shift)`
        : `INJECTED EDIT → "${pending.field}" overwritten to ₹${Number(pending.value).toLocaleString('en-IN')} (site-side change)`
    : null

  return (
    <div className="lab-root">
      <div className="lab-bg" />
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="lab-top">
        <div className="lab-brand" onClick={() => (window.location.href = '/')}>
          <span className="mark">::</span>
          <span>PUL<span className="dna">SE</span></span>
        </div>
        <div className="lab-links">
          <span onClick={() => (window.location.href = '/how-it-works')}>How It Works</span>
          <span onClick={() => (window.location.href = '/monitor')}>Search</span>
          <span onClick={() => (window.location.href = '/observatory')}>Healing Observatory</span>
          <span onClick={() => (window.location.href = '/monitors')}>History</span>
        </div>
        <div className="boundary-chip"><span className="lock">🔒</span> TEST ENVIRONMENT — Production collector locked. Mutations affect this test run only.</div>
      </div>

      <div className="lab-head">
        <div className="lab-eyebrow">| &nbsp;RESILIENCE LAB&nbsp; |</div>
        <h1 className="lab-title">Break It.<br />Watch It Heal.</h1>
        <p className="lab-sub">
          PULSE captures a real baseline with the <b>live production collector</b>. You edit the extraction like a real site
          change would — the edited output is <b>injected into the exact production validation pipeline</b>. Broken edits fail
          validation and trigger Bright Data healing. Plausible-but-extreme edits are distrusted. Healing runs on an isolated
          lab clone — production is never modified.
        </p>
      </div>

      <div className="lab-controls">
        <div className="seg">
          {(['AMAZON', 'FLIPKART', 'WEB'] as const).map((t) => (
            <button key={t} className={sourceType === t ? 'on' : ''} onClick={() => setSourceType(t)}>
              {t}
            </button>
          ))}
        </div>
        <button className="lab-start" onClick={startSession} disabled={busy}>
          {starting ? 'Starting…' : session ? 'Restart Session ↻' : 'Start Session →'}
        </button>
        <div className="lab-note">
          Baseline uses the REAL collector against the live site. Refreshing this page resets the test session only —
          monitors and history are untouched.
        </div>
      </div>

      {error && <div className="err-line">⚠ {error}</div>}

      {/* MONITOR CARD — mirrors the injected edit while a test runs */}
      {baseline && monitorStatus && session && (
        <div className="monitor-card">
          <div className="mc-name">
            {card.name}
            {card.injected && <span className="mc-inj-tag">INJECTED</span>}
          </div>
          <div className={`mc-price${card.broken ? ' mc-broken' : ''}`}>
            {card.broken
              ? <span className="mc-broken-price">₹ — NOT FOUND</span>
              : <>₹{card.price?.toLocaleString?.()}<small> {card.currency}</small></>}
          </div>
          <div className={`mc-status ${monitorStatus.cls}`} style={{ color: monitorStatus.color }}>{monitorStatus.label}</div>
          <div className="mc-meta-wrap">
            <div className="mc-meta">
              last verified {new Date(session.status === 'RECOVERED' ? (session.events[session.events.length - 1]?.ts ?? baseline.capturedAt) : baseline.capturedAt).toLocaleTimeString()}<br />
              collector {session.productionCollectorId.slice(0, 14)}…<br />
              lab clone {session.labCollectorId ? `${session.labCollectorId.slice(0, 14)}…` : 'provisioning…'}
            </div>
            <PulseLine events={session.events.map((e) => ({ ts: Date.parse(e.ts) }))} />
          </div>
        </div>
      )}

      {/* PHASE RAIL */}
      {session && baseline && (
        <div className="rail" data-testid="phase-rail">
          {RAIL_STAGES.map((stage, i) => (
            <span key={stage} style={{ display: 'contents' }}>
              {i > 0 && <span className="rail-sep" />}
              <span className={`rail-stage${i < rail ? ' done' : ''}${i === rail ? ' now' : ''}`}>
                <span className="rail-dot" />
                {stage}
              </span>
            </span>
          ))}
        </div>
      )}

      {/* HEALER VERDICT */}
      {verdict && (
        <div className={`verdict tone-${verdict.tone}`} data-testid="healer-verdict">
          <div className="verdict-title">
            <span className="dot" style={{ width: 8, height: 8, borderRadius: '50%', background: 'currentColor', boxShadow: '0 0 10px currentColor', display: 'inline-block' }} />
            {verdict.title}
          </div>
          {verdict.lines.map((l, i) => (
            <div key={i} className="verdict-line">{l}</div>
          ))}
        </div>
      )}

      {/* EXTRACTION CONSOLE: LIVE EXTRACTION | EDIT & RUN */}
      <div className="console-grid">
        <div className="panel">
          <div className="panel-head">
            <span className="panel-tag">LIVE EXTRACTION</span>
            {extractionStage !== 'idle' && extractionStage !== 'scanning' && (
              <span className="ex-state ok"><span className="dot" />COLLECTOR CONNECTED</span>
            )}
            {extractionStage === 'scanning' && (
              <span className="ex-state scan"><span className="dot" />SCANNING LIVE SITE…</span>
            )}
          </div>

          {extractionStage === 'idle' && (
            <div className="empty">
              Start a session and PULSE scans the live site with the real production collector.<br />
              The captured extraction appears here — then you get to break it.
            </div>
          )}

          {extractionStage === 'scanning' && session && (
            <div className="ex-card">
              <div className="ex-head"><span>LIVE EXTRACTION</span><span className="ex-state scan"><span className="dot" />RUNNING PRODUCTION COLLECTOR</span></div>
              <div className="scanning-line">target&nbsp;&nbsp;&nbsp;{session.targetUrl || 'resolving…'}</div>
              <div className="scanning-line">collector {session.productionCollectorId || 'loading…'}</div>
              <div className="scanning-line">status&nbsp;&nbsp;waiting for live response…</div>
            </div>
          )}

          {(extractionStage === 'baseline') && baseline && (
            <div className="ex-card">
              <div className="ex-head">
                <span>BASELINE CAPTURE</span>
                <span className="ex-state ok"><span className="dot" />HEALTHY</span>
              </div>
              <div className="ex-row ok"><span className="ex-k">product_name</span><span className="ex-v">{baseline.normalized.productName}</span></div>
              <div className="ex-row ok"><span className="ex-k">price</span><span className="ex-v price">₹{baseline.normalized.price.toLocaleString('en-IN')} {baseline.normalized.currency}</span></div>
              <div className="ex-row ok"><span className="ex-k">availability</span><span className="ex-v">{baseline.normalized.availability}</span></div>
              {fields.filter((k) => !['price', 'current_price', 'offer_price', 'product_name', 'title', 'name', 'availability', 'availability_status'].includes(k)).map((k) => {
                const v = formatRawValue(baseline.raw[k])
                return <div className="ex-row ok" key={k}><span className="ex-k">{k}</span><span className={`ex-v ${v.kind === 'price' ? 'price' : ''}`}>{v.text}</span></div>
              })}
              <div className="ex-foot">
                captured {new Date(baseline.capturedAt).toLocaleTimeString()} · {(baseline.durationMs / 1000).toFixed(1)}s round-trip<br />
                source of truth: Bright Data Scraper Studio — read-only
              </div>
            </div>
          )}

          {extractionStage === 'mutated' && baseline && diffRows.length > 0 && (
            <div className="ex-card">
              <div className="ex-head">
                <span>MUTATED OUTPUT · INJECTED INTO PIPELINE</span>
                <span className="ex-state bad"><span className="dot" />EDITED BY OPERATOR</span>
              </div>
              {diffRows.map((r) => {
                if (r.mode === 'killed') {
                  return <div className="ex-row killed" key={r.key} data-field={r.key}><span className="ex-k">{r.key}</span><span className="ex-v">— NOT FOUND</span></div>
                }
                if (r.mode === 'renamed') {
                  return (
                    <div className="ex-row edited" key={r.key}>
                      <span className="ex-k">{r.key}</span>
                      <span className="ex-v"><span className="ex-old">{r.key}</span>{r.afterKey} ← selector moved</span>
                    </div>
                  )
                }
                if (r.mode === 'edited') {
                  const beforeV = formatRawValue(baseline.raw[r.key])
                  const afterV = formatRawValue(session!.mutatedRaw![r.afterKey])
                  return (
                    <div className="ex-row edited" key={r.key} data-field={r.key}>
                      <span className="ex-k">{r.key}</span>
                      <span className="ex-v"><span className="ex-old">{beforeV.text}</span>{afterV.text}</span>
                    </div>
                  )
                }
                const v = formatRawValue(baseline.raw[r.key])
                return <div className="ex-row" key={r.key}><span className="ex-k">{r.key}</span><span className={`ex-v ${v.kind === 'price' ? 'price' : ''}`}>{v.text}</span></div>
              })}
              <div className="ex-foot">this edited JSON is what the real normalize + validate + heal pipeline sees right now</div>
            </div>
          )}

          {extractionStage === 'healed' && baseline && session && (
            <div className="ex-card">
              <div className="ex-head">
                <span>HEALED OUTPUT</span>
                <span className="ex-state ok"><span className="dot" />RECOVERED</span>
              </div>
              <div className="ex-row ok"><span className="ex-k">price</span><span className="ex-v price">₹{(session.healedPrice ?? baseline.normalized.price).toLocaleString('en-IN')}</span></div>
              <div className="ex-row ok"><span className="ex-k">availability</span><span className="ex-v">{baseline.normalized.availability}</span></div>
              <div className="ex-foot">
                repaired by Bright Data · re-run on the live page · re-validated against the same schema<br />
                healing evidence persisted in healing_events — see Observatory
              </div>
            </div>
          )}
        </div>

        {/* EDIT & RUN */}
        <div className="panel">
          <div className="panel-head">
            <span className="panel-tag">EDIT THE EXTRACTION · RUN</span>
            {!!session && baseline && <span className="panel-live">{session.events.length} EVENTS</span>}
          </div>

          {statusMeta && (
            <div className="status-banner" style={{ color: statusMeta.color, background: statusMeta.bg }}>
              {ACTIVE_STATUSES.has(session!.status) && <span className="panel-live" />}
              {statusMeta.label}
            </div>
          )}

          {!session || !baseline ? (
            <div className="empty">
              {session && session.status === 'CAPTURING_BASELINE'
                ? 'Capturing baseline from the live production collector…'
                : 'No active baseline. Start a session above.'}
            </div>
          ) : (
            <>
              <div className="field-label">Scenario presets</div>
              <div className="presets">
                <button
                  className="preset"
                  disabled={busy}
                  onClick={() => runTest({ type: 'CHANGE_VALUE', field: 'price', value: legitDropValue })}
                >
                  LEGIT PRICE DROP<small>₹{legitDropValue.toLocaleString()} vs ₹{baseline.normalized.price.toLocaleString()} → should pass as VERIFIED</small>
                </button>
                <button
                  className="preset danger"
                  disabled={busy}
                  onClick={() => runTest({ type: 'REMOVE_FIELD', field: 'price' })}
                >
                  BREAK EXTRACTION<small>delete price field → VALIDATION FAILED → HEALING REQUIRED</small>
                </button>
              </div>

              <div style={{ borderTop: '1px dashed rgba(255,255,255,0.1)', paddingTop: 12, marginTop: 14 }}>
                <div className="field-label">Or edit any field the collector returns</div>
                <div className="fx-list">
                  {fields.map((k) => {
                    const v = formatRawValue(baseline.raw[k])
                    const isPending = pending?.field === k
                    return (
                      <div className={`fx-row${isPending ? ' pending' : ''}`} key={k} data-field={k}>
                        <span className="fx-key">{k}</span>
                        <span className="fx-eq">=</span>
                        <span className="fx-val">{v.text}</span>
                        <span className="fx-btns">
                          <button className={`fx-btn${isPending && pending?.type === 'REMOVE_FIELD' ? ' sel' : ''}`} disabled={busy} onClick={() => setEdit({ type: 'REMOVE_FIELD', field: k })}>KILL</button>
                          <button className={`fx-btn${isPending && pending?.type === 'RENAME_FIELD' ? ' sel' : ''}`} disabled={busy} onClick={() => setEdit({ type: 'RENAME_FIELD', field: k })}>MOVE</button>
                          {v.kind === 'price' && (
                            <button className={`fx-btn${isPending && pending?.type === 'CHANGE_VALUE' ? ' sel' : ''}`} disabled={busy} onClick={() => setEdit({ type: 'CHANGE_VALUE', field: k, value: Number(v.text.replace(/[^\d.]/g, '')) || 0 })}>SET ₹</button>
                          )}
                        </span>
                        {isPending && pending?.type === 'CHANGE_VALUE' && (
                          <span style={{ display: 'contents' }}>
                            <input
                              className="fx-value-input"
                              type="number"
                              inputMode="decimal"
                              placeholder="new value"
                              value={valueInput}
                              disabled={busy}
                              onChange={(e) => setValueInput(e.target.value)}
                              onKeyDown={(e) => { if (e.key === 'Enter') applyValue(k) }}
                            />
                            <button className="fx-btn" disabled={busy} onClick={() => applyValue(k)}>APPLY</button>
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
                {pendingDesc && <div className="pending-desc">{pendingDesc}</div>}
              </div>

              <button className="run-btn" onClick={() => runTest()} disabled={busy || !pending}>
                {runningTest ? 'Running…' : session.status === 'HEALING' ? 'Bright Data healing in progress…' : pending ? 'RUN RESILIENCE TEST ▸' : 'Select an edit above to arm the test'}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="lab-grid">
        {/* LEFT: PRODUCTION COLLECTOR (LOCKED) + HEALED COLLECTOR AFTER RECOVERY */}
        <div className="panel">
          <div className="panel-head">
            <span className="panel-tag">PRODUCTION COLLECTOR</span>
            <span className="locked-tag">🔒 LOCKED · READ-ONLY</span>
          </div>
          {!session?.contract ? (
            <div className="empty">
              Start a session to load the real collector configuration:<br />IDs, extraction contract, adapter mapping and validation schema — read from runtime, not mocked.
            </div>
          ) : (
            <>
              <div className="code-block">
                <span className="c-dim">{'//'} live configuration · source of truth: Bright Data Scraper Studio{'\n'}</span>
                <span className="c-key">collector</span>   {session.productionCollectorId}{'\n'}
                <span className="c-key">target</span>      <span className="c-str">&ldquo;{session.contract.targetUrl.slice(0, 72)}…&rdquo;</span>{'\n'}
                <span className="c-key">extract</span>     product_name, price(INR), currency,{'\n'}
                {'           '}availability_status, image_url, product_url{'\n'}
                <span className="c-key">validate</span>    <span className="c-dim">{session.contract.zodFields.length}-field zod schema</span>{'\n'}
                <span className="c-key">anomaly</span>     <span className="c-dim">{session.contract.anomalyRule}</span>{'\n'}
                <span className="c-key">write</span>       price_observations · scrape_runs · healing_events
              </div>

              {session.contract.zodFields.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <div className="field-label">Validation contract ({session.contract.adapterSourceName})</div>
                  <div className="chips">
                    {session.contract.zodFields.map((f) => (
                      <span key={f} className="chip">{f}</span>
                    ))}
                  </div>
                </div>
              )}

              {session.status === 'RECOVERED' && session.labCollectorId && (
                <div className="healed-card">
                  <div className="healed-head">
                    <span className="healed-title"><span className="dot" style={{ width: 9, height: 9, borderRadius: '50%', background: '#2ee56b', boxShadow: '0 0 12px #2ee56b', display: 'inline-block' }} /> {session.recoveryNote ? 'COLLECTOR VERIFIED' : 'HEALED COLLECTOR'}</span>
                    <span className="locked-tag" style={{ color: '#2ee56b', borderColor: 'rgba(46,229,107,0.4)' }}>● RECOVERED</span>
                  </div>
                  <div className="kv-v" style={{ lineHeight: 1.9 }}>
                    <span className="c-dim" style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11 }}>clone&nbsp;&nbsp;</span>{session.labCollectorId}<br />
                    <span className="c-dim" style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11 }}>price&nbsp;&nbsp;</span>₹{session.healedPrice?.toLocaleString?.()} re-verified on live page<br />
                    <span className="c-dim" style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11 }}>repair&nbsp;</span>{session.recoveryNote ?? 'Bright Data healing workflow — extraction path regenerated by AI, re-run and re-validated against the same schema'}
                  </div>
                  <div className="lab-note" style={{ marginTop: 10 }}>
                    Full break → heal → recover timeline is persisted in healing_events and visible in the Observatory.
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* RIGHT: LIVE EXECUTION TRACE */}
        <div className="panel">
          <div className="panel-head">
            <span className="panel-tag">EXECUTION TRACE</span>
            {!!session && <span className="panel-live">{session.events.length} EVENTS</span>}
          </div>
          {!session || session.events.length === 0 ? (
            <div className="empty">
              Every step of the pipeline appears here in real time:<br />
              baseline capture → injected edit → normalization → schema + anomaly validation → Bright Data healing → re-run → re-validate → recovery.
            </div>
          ) : (
            <div className="trace" ref={traceRef}>
              {session.events.map((ev, i) => (
                <div key={i} className="ev">
                  <span className="ev-ts">{new Date(ev.ts).toLocaleTimeString()}</span>
                  <span className="ev-phase" style={{ color: LEVEL_COLOR[ev.level] }}>{ev.phase}</span>
                  <span className="ev-msg" style={{ color: ev.level === 'error' ? '#ff8585' : undefined }}>{ev.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
