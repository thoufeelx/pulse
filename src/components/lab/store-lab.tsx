'use client'

import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import type { LabEvent, LabSession } from '@/lib/lab/store'
import type { StoreEdit, StoreField, StorePage, ResolvedField } from '@/lib/store/types'
import { renderFieldLines, resolveView } from '@/lib/store/render'
import { adviseEdit, worstAdvice } from '@/lib/validation/edit-advisor'
import type { EditAdvice } from '@/lib/validation/rules'
import PulseLine from '@/components/pulse/pulse-line'

/**
 * PULSE MART — the store-mode Resilience Lab.
 *
 * Left panel: the product's ORIGINAL card + code lines. Right panel: the SAME
 * card and lines exactly as they are served right now, editable in place.
 * SAVE & INJECT publishes the edits to the live storefront (the HTML really
 * changes and STAYS changed through a live-proof window you can open in a new
 * tab), Bright Data's collector re-scrapes it, and the terminal narrates
 * whatever reality returns.
 */

const ACTIVE = new Set(['CAPTURING_BASELINE', 'RUNNING', 'HEALING'])
const TERMINAL = new Set(['HEALTHY_PASS', 'ANOMALY_DETECTED', 'RECOVERED', 'HEAL_FAILED'])

const LEVEL_COLOR: Record<string, string> = {
  info: 'rgba(255,255,255,0.55)',
  success: '#7dd3a8',
  warn: '#ffb84d',
  error: '#ff5c5c',
  heal: '#2ee56b',
}

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  CAPTURING_BASELINE: { label: 'CAPTURING BASELINE · LIVE STORE', color: '#ffb84d', bg: 'rgba(255,184,77,0.12)' },
  READY: { label: 'ARMED · BASELINE VERIFIED FROM THE LIVE STORE', color: '#7dd3a8', bg: 'rgba(125,211,168,0.1)' },
  RUNNING: { label: 'INJECTION LIVE · RE-SCRAPING THE REAL PAGE', color: '#ffb84d', bg: 'rgba(255,184,77,0.12)' },
  HEALING: { label: 'HEALING · BRIGHT DATA IS REPAIRING THE COLLECTOR', color: '#ffb84d', bg: 'rgba(255,184,77,0.14)' },
  HEALTHY_PASS: { label: 'VERIFIED · LEGITIMATE CHANGE TRUSTED', color: '#7dd3a8', bg: 'rgba(125,211,168,0.1)' },
  ANOMALY_DETECTED: { label: 'UNVERIFIED · HUMAN CHECK REQUIRED', color: '#ffb84d', bg: 'rgba(255,184,77,0.14)' },
  RECOVERED: { label: 'RECOVERED · SOURCE RESTORED TO 100%', color: '#2ee56b', bg: 'rgba(46,229,107,0.12)' },
  HEAL_FAILED: { label: 'HEAL FAILED · TRACE IN OBSERVATORY', color: '#ff3b3b', bg: 'rgba(255,59,59,0.16)' },
  SESSION_FAILED: { label: 'SESSION FAILED', color: '#ff3b3b', bg: 'rgba(255,59,59,0.16)' },
}

const FIELD_LABEL: Record<StoreField, string> = {
  name: 'product name',
  price: 'price',
  availability: 'availability',
}

const CSS = `
.sl-root{min-height:100vh;background:#050607;color:#fff;font-family:var(--font-inter),'Inter',sans-serif;padding:clamp(20px,2vw,40px) clamp(24px,4vw,72px);position:relative;}
.sl-bg{position:fixed;inset:0;pointer-events:none;z-index:0;background:
  radial-gradient(ellipse 80% 45% at 50% -10%, rgba(255,59,59,0.08), transparent 60%),
  radial-gradient(ellipse 50% 35% at 90% 110%, rgba(15,98,214,0.06), transparent 58%),
  repeating-linear-gradient(0deg, rgba(255,255,255,0.02) 0 1px, transparent 1px 54px),
  #050607;}
.sl-root>*{position:relative;z-index:1;}
.sl-head{margin-bottom:clamp(18px,2vw,26px);}
.sl-eyebrow{display:inline-block;font-size:10.5px;letter-spacing:3.5px;color:#ff3b3b;border-top:1px solid #ff3b3b;border-bottom:1px solid #ff3b3b;padding:5px 0;margin-bottom:14px;}
.sl-title{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(32px,4vw,58px);line-height:1.04;letter-spacing:-0.02em;text-transform:uppercase;}
.sl-sub{font-size:clamp(13px,1vw,15.5px);color:rgba(255,255,255,0.62);max-width:76ch;line-height:1.65;margin-top:10px;}
.sl-sub b{color:#fff;}
.sl-storelink{display:inline-flex;align-items:center;gap:8px;margin-top:14px;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11.5px;letter-spacing:.6px;color:#8ab6ff;border:1px solid rgba(138,182,255,0.4);background:rgba(15,98,214,0.12);border-radius:999px;padding:8px 16px;text-decoration:none;transition:all .25s;}
.sl-storelink:hover{background:rgba(15,98,214,0.25);}
.sl-grid3{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px;margin-bottom:clamp(20px,2vw,30px);}
.sl-prod{background:rgba(11,13,14,0.85);border:1px solid rgba(255,255,255,0.09);border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:10px;transition:border-color .25s,transform .25s;}
.sl-prod:hover{border-color:rgba(255,59,59,0.5);transform:translateY(-2px);}
.sl-prod img{width:100%;height:150px;object-fit:contain;background:#0a0c0d;border-radius:10px;padding:8px;}
.sl-prod .nm{font-weight:600;font-size:14px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:39px;}
.sl-prod .pr{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:22px;color:#fff;}
.sl-prod .rv{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:9.5px;letter-spacing:1px;color:rgba(255,255,255,0.4);}
.sl-open{background:#ff3b3b;color:#fff;border:none;border-radius:999px;font-weight:700;font-size:12.5px;padding:10px 0;cursor:pointer;transition:box-shadow .25s;width:100%;margin-top:auto;}
.sl-open:hover:not(:disabled){box-shadow:0 0 24px rgba(255,59,59,0.5);}
.sl-open:disabled{opacity:.4;cursor:not-allowed;}

/* PRODUCT VIEW */
.pv-card{display:grid;grid-template-columns:minmax(200px,1.3fr) auto auto;gap:clamp(16px,2vw,40px);align-items:center;background:rgba(11,13,14,0.82);border:1px solid rgba(255,255,255,0.1);border-radius:18px;padding:clamp(16px,1.6vw,26px) clamp(20px,2.2vw,36px);margin-bottom:16px;}
.pv-name{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:600;font-size:clamp(14px,1.2vw,18px);line-height:1.35;}
.pv-price{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(26px,2.6vw,42px);white-space:nowrap;}
.pv-price small{font-size:.4em;font-weight:400;color:rgba(255,255,255,0.55);}
.pv-status{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11.5px;font-weight:700;letter-spacing:1.4px;display:flex;align-items:center;gap:8px;}
.pv-status .dot{width:9px;height:9px;border-radius:50%;background:currentColor;box-shadow:0 0 12px currentColor;animation:pulse-dot 1.4s ease-in-out infinite;}
@keyframes pulse-dot{0%,100%{opacity:1;}50%{opacity:.25;}}
.pv-delta{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;letter-spacing:.8px;color:rgba(255,255,255,0.5);margin-top:6px;line-height:1.7;}
.pv-delta b{color:#ffd58a;}
.pv-price .pv-old{text-decoration:line-through;opacity:.4;font-size:.55em;font-weight:400;margin-right:10px;}

/* MINI PRODUCT CARDS — the same card twice: pristine vs what is served now */
.mc{border:1px solid rgba(255,255,255,0.09);background:#0a0c0d;border-radius:12px;padding:12px;display:flex;gap:13px;align-items:center;margin-bottom:12px;}
.mc img,.mc .mc-fallback{width:76px;height:76px;object-fit:contain;background:#07090a;border-radius:9px;padding:5px;flex:none;font-size:30px;font-weight:800;color:rgba(255,255,255,0.18);display:flex;align-items:center;justify-content:center;}
.mc-body{min-width:0;flex:1;display:flex;flex-direction:column;gap:3px;}
.mc-name{font-size:12.5px;font-weight:600;line-height:1.35;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;}
.mc-name .mc-old-inline{text-decoration:line-through;color:rgba(255,95,95,0.75);font-weight:400;margin-right:6px;}
.mc-name .mc-new-inline{color:#7dd3a8;}
.mc-price{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:17.5px;}
.mc-price .mc-old{text-decoration:line-through;color:rgba(255,95,95,0.8);font-size:.68em;font-weight:400;margin-right:8px;}
.mc-price .mc-new{color:#7dd3a8;}
.mc-stock{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:9.5px;font-weight:700;letter-spacing:1.2px;display:inline-flex;align-items:center;gap:6px;text-transform:uppercase;}
.mc-stock .dot{width:7px;height:7px;border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor;flex:none;}
.mc-stock.in{color:#7dd3a8;}
.mc-stock.out{color:#ff8f8f;}
.mc-stock.mid{color:#ffb84d;}
.mc-removed{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:9.5px;font-weight:700;letter-spacing:1.2px;color:#ff8f8f;background:rgba(255,59,59,0.08);border:1px dashed rgba(255,59,59,0.4);border-radius:6px;padding:3px 8px;width:fit-content;}
.mc-rev{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:9px;letter-spacing:1px;color:rgba(255,255,255,0.35);}

/* EDIT ADVISOR — what the gate will say about a value BEFORE it is injected */
.advise-chip{margin-top:8px;font-size:11px;line-height:1.6;border-radius:8px;padding:7px 11px;border:1px solid;animation:ev-in .25s ease;}
.advise-chip b{display:block;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:8.5px;letter-spacing:1.4px;margin-bottom:3px;}
.advise-chip .adv-detail{display:block;color:rgba(255,255,255,0.55);margin-top:3px;}
.advise-chip.ok{border-color:rgba(125,211,168,0.4);background:rgba(125,211,168,0.07);color:#a9dfc0;}
.advise-chip.caution{border-color:rgba(255,184,77,0.45);background:rgba(255,184,77,0.07);color:#ffd58a;}
.advise-chip.danger{border-color:rgba(255,95,95,0.55);background:rgba(255,59,59,0.08);color:#ffb3b3;}
.advise-chip.reject{border-color:rgba(255,59,59,0.75);background:rgba(255,59,59,0.12);color:#ff8f8f;}
.advise-chip .adv-icon{margin-right:6px;}
.inject-btn.hot{box-shadow:inset 0 0 0 2px rgba(255,184,77,0.65);}
.inject-btn.hot:hover:not(:disabled){box-shadow:inset 0 0 0 2px rgba(255,184,77,0.65),0 0 30px rgba(255,59,59,0.5);}

.stay-banner.proof{background:linear-gradient(90deg,rgba(125,211,168,0.16),rgba(125,211,168,0.06));border-color:rgba(125,211,168,0.55);}
.stay-banner.proof b{color:#a7e8c6;}
.stay-banner.proof span.txt{color:rgba(214,245,228,0.92);}
.stay-banner.proof .clock{color:#7dd3a8;}
.stay-banner.proof a{margin-left:auto;flex:none;}
.stay-banner.proof .clock{margin-left:14px;}

.panels{display:grid;grid-template-columns:minmax(320px,1fr) minmax(340px,1fr) minmax(300px,0.95fr);gap:14px;align-items:start;margin-bottom:16px;}
@media(max-width:1240px){.panels{grid-template-columns:1fr 1fr;}.term-panel{grid-column:1/-1;}}
@media(max-width:820px){.panels{grid-template-columns:1fr;}}
.panel{background:rgba(11,13,14,0.85);border:1px solid rgba(255,255,255,0.09);border-radius:16px;padding:18px;min-height:380px;display:flex;flex-direction:column;backdrop-filter:blur(10px);}
.panel-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;}
.panel-tag{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;font-weight:700;letter-spacing:1.5px;color:rgba(255,255,255,0.45);}

.code-line{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11.5px;line-height:1.75;background:#07090a;border:1px solid rgba(255,255,255,0.07);border-left-width:3px;border-radius:8px;padding:10px 12px;margin-bottom:8px;white-space:pre-wrap;word-break:break-word;color:rgba(235,238,232,0.82);}
.code-line.orig{border-left-color:rgba(255,255,255,0.14);}
.code-line.live{border-left-color:rgba(46,229,107,0.45);}
.code-line.changed{border-left-color:rgba(255,184,77,0.7);background:rgba(255,184,77,0.05);}
.code-line .ln{color:rgba(255,255,255,0.28);margin-right:10px;}
.code-line .lbl{display:block;font-size:9px;letter-spacing:1.6px;color:rgba(255,255,255,0.34);text-transform:uppercase;margin-bottom:5px;}
.code-line .removed-tag{color:#ff8f8f;}
.cl-actions{display:flex;gap:5px;margin-top:7px;flex-wrap:wrap;}
.mini-btn{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:9px;font-weight:700;letter-spacing:.8px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.14);border-radius:6px;color:rgba(255,255,255,0.62);padding:4px 8px;cursor:pointer;transition:all .2s;}
.mini-btn:hover{border-color:#ff3b3b;color:#fff;}
.mini-btn.sel{border-color:#ff3b3b;background:rgba(255,59,59,0.16);color:#fff;}
.mini-input{width:170px;background:#101315;border:1px solid rgba(255,59,59,0.45);border-radius:7px;color:#fff;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:11.5px;padding:6px 9px;outline:none;}
.pending-desc{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10.5px;color:#ffb84d;background:rgba(255,184,77,0.07);border:1px dashed rgba(255,184,77,0.4);border-radius:8px;padding:8px 11px;margin:8px 0;line-height:1.6;}
.inject-btn{margin-top:10px;background:#ff3b3b;color:#fff;border:none;border-radius:999px;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:13.5px;letter-spacing:.5px;padding:12px 18px;cursor:pointer;transition:all .3s;text-transform:uppercase;width:100%;}
.inject-btn:hover:not(:disabled){box-shadow:0 0 30px rgba(255,59,59,0.5);}
.inject-btn:disabled{opacity:.35;cursor:not-allowed;box-shadow:none;}
.reset-btn{margin-top:8px;background:transparent;color:rgba(255,255,255,0.65);border:1px solid rgba(255,255,255,0.2);border-radius:999px;font-weight:600;font-size:12px;padding:10px 18px;cursor:pointer;width:100%;transition:all .25s;}
.reset-btn:hover{color:#fff;border-color:#fff;}
.empty-note{color:rgba(255,255,255,0.38);font-size:12.5px;line-height:1.7;}

.term{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:8px;max-height:520px;padding-right:4px;}
.ev{display:flex;gap:9px;font-size:12px;line-height:1.5;animation:ev-in .3s ease;}
@keyframes ev-in{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:none;}}
.ev-ts{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:9.5px;color:rgba(255,255,255,0.3);white-space:nowrap;padding-top:2px;}
.ev-phase{flex:none;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:9px;font-weight:700;letter-spacing:1px;border:1px solid currentColor;border-radius:5px;padding:2px 6px;height:fit-content;margin-top:1px;}
.ev-msg{color:rgba(235,238,232,0.85);word-break:break-word;}

.verdict{border-radius:14px;padding:14px 18px;margin-bottom:16px;animation:ev-in .45s ease;}
.verdict.v-unverified{border:1px solid rgba(255,184,77,0.5);background:rgba(255,184,77,0.07);}
.verdict.v-recovered{border:1px solid rgba(46,229,107,0.45);background:rgba(46,229,107,0.07);}
.verdict.v-trusted{border:1px solid rgba(125,211,168,0.5);background:rgba(125,211,168,0.08);}
.verdict.v-failed{border:1px solid rgba(255,59,59,0.5);background:rgba(255,59,59,0.08);}
.verdict-title{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:13px;letter-spacing:1.2px;margin-bottom:6px;}
.verdict-line{font-size:12.5px;line-height:1.65;color:rgba(235,238,232,0.78);}
.verdict a{color:#ffd58a;}

.hist-strip{display:flex;gap:10px;overflow-x:auto;padding:4px 0 14px;}
.hist-chip{flex:none;background:rgba(11,13,14,0.85);border:1px solid rgba(255,255,255,0.09);border-radius:10px;padding:9px 13px;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:10px;color:rgba(255,255,255,0.6);cursor:pointer;transition:border-color .25s;line-height:1.7;}
.hist-chip:hover{border-color:rgba(255,59,59,0.5);}
.hist-chip .st{font-weight:700;}

/* STAY-ON-PAGE GUARD — shown the whole time a live run is driving Bright Data */
.stay-banner{position:sticky;top:10px;z-index:60;display:flex;align-items:center;gap:12px;background:linear-gradient(90deg,rgba(255,184,77,0.16),rgba(255,184,77,0.07));border:1px solid rgba(255,184,77,0.55);border-radius:12px;padding:11px 16px;margin-bottom:14px;backdrop-filter:blur(8px);animation:banner-in .4s ease;}
.stay-banner .ico{font-size:17px;animation:blink-warn 1.1s ease-in-out infinite;}
@keyframes blink-warn{0%,100%{opacity:1;}50%{opacity:.25;}}
.stay-banner b{color:#ffd58a;}
.stay-banner span.txt{font-size:12px;line-height:1.55;color:rgba(255,236,200,0.92);}
.stay-banner .clock{margin-left:auto;flex:none;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:13px;font-weight:700;color:#ffb84d;}

/* LIVE HEALING RAIL — every lit step is real state, never cosmetic */
.stages{display:flex;align-items:center;background:rgba(11,13,14,0.82);border:1px solid rgba(255,255,255,0.09);border-radius:14px;padding:16px 20px;margin-bottom:16px;overflow-x:auto;}
.stage{display:flex;flex-direction:column;align-items:center;gap:7px;min-width:72px;}
.stage-dot{width:27px;height:27px;border-radius:50%;border:2px solid rgba(255,255,255,0.16);display:flex;align-items:center;justify-content:center;font-size:12px;color:rgba(255,255,255,0.32);background:#0a0c0d;transition:all .45s;}
.stage.done .stage-dot{border-color:rgba(46,229,107,0.55);color:#2ee56b;background:rgba(46,229,107,0.08);}
.stage.active .stage-dot{border-color:#ff3b3b;color:#ff3b3b;box-shadow:0 0 18px rgba(255,59,59,0.55);animation:stage-pulse 1.15s ease-in-out infinite;}
@keyframes stage-pulse{0%,100%{transform:scale(1);}50%{transform:scale(1.18);}}
.stage-name{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:8.5px;letter-spacing:1.3px;color:rgba(255,255,255,0.38);white-space:nowrap;}
.stage.active .stage-name{color:#fff;}
.stage.done .stage-name{color:rgba(46,229,107,0.75);}
.stage-link{height:2px;flex:1;min-width:16px;background:rgba(255,255,255,0.1);margin:0 7px 19px;border-radius:2px;position:relative;overflow:hidden;}
.stage-link.done{background:rgba(46,229,107,0.45);}
.stage-link.active::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,59,59,0.8),transparent);animation:rail-sweep 1.05s linear infinite;}
@keyframes rail-sweep{from{transform:translateX(-100%);}to{transform:translateX(100%);}}

/* BIG HEALING VISUAL — concentric pulse rings while Bright Data repairs */
.heal-visual{display:flex;align-items:center;gap:18px;background:rgba(11,13,14,0.82);border:1px solid rgba(255,184,77,0.35);border-radius:16px;padding:16px 20px;margin-bottom:16px;}
.rings{position:relative;width:64px;height:64px;flex:none;}
.rings i{position:absolute;inset:0;border:2px solid #2ee56b;border-radius:50%;opacity:0;animation:ring-out 1.9s cubic-bezier(.2,.6,.35,1) infinite;}
.rings i:nth-child(2){animation-delay:.65s;}
.rings i:nth-child(3){animation-delay:1.3s;}
@keyframes ring-out{0%{transform:scale(.28);opacity:.95;}100%{transform:scale(1);opacity:0;}}
.rings .core{position:absolute;inset:24px;background:#2ee56b;border-radius:50%;box-shadow:0 0 18px #2ee56b;animation:core-beat 1.9s ease-in-out infinite;}
@keyframes core-beat{0%,100%{transform:scale(1);opacity:.85;}42%{transform:scale(1.35);opacity:1;}}
.hv-copy{min-width:0;}
.hv-title{font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:14.5px;letter-spacing:1px;color:#2ee56b;text-transform:uppercase;}
.hv-sub{font-size:12px;line-height:1.6;color:rgba(235,238,232,0.72);margin-top:4px;}
.hv-sub b{color:#ffd58a;}
@media(max-width:640px){.heal-visual{flex-direction:column;text-align:center;}.stay-banner .clock{display:none;}}
`

function statusMeta(s?: string) {
  return s ? STATUS_META[s] ?? null : null
}

function stockClass(text: string, dataValue: string): string {
  if (/in stock/i.test(dataValue) || /in stock/i.test(text)) return 'mc-stock in'
  if (/out of stock/i.test(dataValue) || /out of stock/i.test(text)) return 'mc-stock out'
  return 'mc-stock mid'
}

/**
 * The SAME product card rendered twice in the lab — pristine on the left,
 * served-right-now on the right. Diffs are struck-through red → green so a
 * normal user can SEE that the change is real, not narrated.
 */
function MiniCard({ v, page }: { v: Record<StoreField, ResolvedField>; page: StorePage }) {
  const changed = (f: StoreField) => !v[f].removed && v[f].text !== v[f].original.text
  return (
    <div className="mc">
      {page.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- local catalog asset
        <img src={page.image_url} alt={page.name} />
      ) : (
        <div className="mc-fallback">{(page.name.trim()[0] || '·').toUpperCase()}</div>
      )}
      <div className="mc-body">
        <span className="mc-rev">store rev {page.revision} · {page.edits.length === 0 ? 'pristine markup' : `${page.edits.length} operator edit(s) applied`}</span>
        {v.name.removed ? (
          <span className="mc-removed">PRODUCT NAME REMOVED FROM PAGE</span>
        ) : (
          <div className="mc-name">
            {changed('name') && <span className="mc-old-inline">{v.name.original.text}</span>}
            <span className={changed('name') ? 'mc-new-inline' : undefined}>{v.name.text}</span>
          </div>
        )}
        {v.price.removed ? (
          <span className="mc-removed">PRICE REMOVED FROM PAGE</span>
        ) : (
          <div className="mc-price">
            {changed('price') && <span className="mc-old">{v.price.original.text}</span>}
            <span className={changed('price') ? 'mc-new' : undefined}>{v.price.text}</span>
          </div>
        )}
        {v.availability.removed ? (
          <span className="mc-removed">STOCK STATUS REMOVED FROM PAGE</span>
        ) : (
          <span className={stockClass(v.availability.text, v.availability.dataValue)}>
            <span className="dot" /> {v.availability.text}
          </span>
        )}
      </div>
    </div>
  )
}

export function StoreLab() {
  const [pages, setPages] = useState<StorePage[]>([])
  const [pagesError, setPagesError] = useState<string | null>(null)
  const [loadingPages, setLoadingPages] = useState(true)
  const [session, setSession] = useState<(LabSession & { slug?: string }) | null>(null)
  const [starting, setStarting] = useState(false)
  const [injecting, setInjecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [demoRunning, setDemoRunning] = useState(false)
  const [history, setHistory] = useState<Array<{ id: string; label: string; status: string; createdAt: string; price: number | null; healedPrice: number | null }>>([])
  // Edit-builder state: field -> armed edit + input text
  const [armed, setArmed] = useState<Record<StoreField, StoreEdit | null>>({ name: null, price: null, availability: null })
  const [inputs, setInputs] = useState<Record<StoreField, string>>({ name: '', price: '', availability: '' })
  const traceRef = useRef<HTMLDivElement>(null)

  const loadProducts = useCallback(async () => {
    try {
      const res = await fetch('/api/lab/store/products', { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load catalog')
      setPages(data.pages ?? [])
    } catch (e) {
      setPagesError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoadingPages(false)
    }
  }, [])

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch('/api/lab/history', { cache: 'no-store' })
      if (res.ok) setHistory(await res.json())
    } catch {}
  }, [])

  useEffect(() => {
    void loadProducts()
    void loadHistory()
  }, [loadProducts, loadHistory])

  const poll = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/lab/store/session?id=${id}`, { cache: 'no-store' })
      if (!res.ok) return
      setSession(await res.json())
    } catch {}
  }, [])

  /**
   * While Bright Data is repairing, the browser advances the state machine:
   * each tick asks the server to perform ONE cheap heal step. The repair job
   * itself lives inside Bright Data, so this works identically locally and on
   * serverless. The same loop also closes an expired live-proof window.
   */
  const pendingRestoreAt = session?.restoreAt ?? null
  useEffect(() => {
    const proofPending = !!pendingRestoreAt && Date.parse(pendingRestoreAt) > Date.now()
    if (!session || (!ACTIVE.has(session.status) && !proofPending)) return
    const t = setInterval(() => void poll(session.id), 1500)
    let stepping = false
    const step = async () => {
      if (stepping) return
      stepping = true
      try {
        const res = await fetch('/api/lab/store/heal-step', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: session.id }),
        })
        if (res.ok) setSession(await res.json())
      } catch {}
      stepping = false
    }
    void step()
    const s = setInterval(() => void step(), 4000)
    return () => {
      clearInterval(t)
      clearInterval(s)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- drive the CURRENT session; re-arm on id/status/proof-window change
  }, [session?.id, session?.status, pendingRestoreAt, poll])

  /** Ticks once a second while the live-proof window counts down. */
  const [, setNowTick] = useState(0)
  const restoreAt = session?.restoreAt ?? null
  useEffect(() => {
    if (!restoreAt || Date.parse(restoreAt) <= Date.now()) return
    const t = setInterval(() => setNowTick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [restoreAt])

  const lastStatus = session?.status
  useEffect(() => {
    if (!lastStatus) return
    void loadHistory()
  }, [lastStatus, loadHistory])

  /**
   * STAY-ON-PAGE GUARD — while a live run is in flight this browser tab IS the
   * state-machine driver (each poll performs one heal step). Refreshing or
   * leaving stalls the run until someone reopens it, so we warn loudly:
   * beforeunload catches refresh/close; a capture-phase click handler catches
   * same-tab link navigation. External/new-tab links stay allowed.
   */
  const liveRun = !!session && ACTIVE.has(session.status)
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    if (!liveRun) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
      return ''
    }
    const onClickCapture = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.('a')
      if (!a) return
      const href = a.getAttribute('href')
      if (!href || href.startsWith('#')) return
      if (a.target === '_blank') return // new tabs never interrupt the driver
      try {
        if (new URL(a.href, window.location.href).origin !== window.location.origin) return
      } catch { return }
      const ok = window.confirm(
        'A live PULSE run is in progress.\n\nThis tab is driving Bright Data\'s repair step by step — leaving or refreshing now stalls the run.\n\nLeave anyway?'
      )
      if (!ok) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    document.addEventListener('click', onClickCapture, true)
    const t0 = Date.parse(session?.healJob?.startedAt ?? session?.createdAt ?? '')
    setElapsed(Math.max(0, Math.floor((Date.now() - t0) / 1000)))
    const t = setInterval(() => setElapsed(Math.max(0, Math.floor((Date.now() - t0) / 1000))), 1000)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      document.removeEventListener('click', onClickCapture, true)
      clearInterval(t)
    }
  }, [liveRun, session?.healJob?.startedAt, session?.createdAt])

  /** Which stage of the real pipeline is lit right now (-1 = idle between runs). */
  const stageIndex = (() => {
    switch (session?.status) {
      case 'CAPTURING_BASELINE': return 0
      case 'RUNNING': return 2
      case 'HEALING': {
        const p = session.healJob?.phase
        if (p === 'verifying') return 5
        if (p === 'gate_approved') return 4
        return 3
      }
      case 'ANOMALY_DETECTED':
      case 'RECOVERED':
      case 'HEALTHY_PASS':
      case 'HEAL_FAILED':
        return 6
      default: return -1
    }
  })()

  useEffect(() => {
    if (traceRef.current) traceRef.current.scrollTop = traceRef.current.scrollHeight
  }, [session?.events?.length])

  const startSession = async (slug: string) => {
    setStarting(true)
    setError(null)
    setArmed({ name: null, price: null, availability: null })
    setInputs({ name: '', price: '', availability: '' })
    try {
      const res = await fetch('/api/lab/store/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug }),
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

  /** Clicking an action arms it; clicking the already-armed action disarms it. */
  const arm = (field: StoreField, kind: StoreEdit['kind'], currentValue: string) => {
    if (session && ACTIVE.has(session.status)) return
    setInputs((s) => ({ ...s, [field]: kind === 'VALUE_CHANGE' && field === 'price' ? currentValue.replace(/[^\d.]/g, '') : '' }))
    setArmed((a) => ({ ...a, [field]: a[field]?.kind === kind ? a[field] : { field, kind } }))
  }

  const collectEdits = (): StoreEdit[] | null => {
    const out: StoreEdit[] = []
    for (const f of ['name', 'price', 'availability'] as StoreField[]) {
      const e = armed[f]
      if (!e) continue
      if (e.kind !== 'REMOVE_NODE') {
        const val = inputs[f].trim()
        if (!val) return null // every armed edit needs its input filled
        if (f === 'price') {
          const n = Number(val.replace(/[^\d.]/g, ''))
          if (!Number.isFinite(n) || n <= 0) return null
        }
        out.push({ ...e, to: val })
      } else {
        out.push({ ...e })
      }
    }
    return out.length ? out : null
  }

  const inject = async () => {
    if (!session) return
    const edits = collectEdits()
    if (!edits) {
      setError('Arm at least one edit and fill in its new value.')
      return
    }
    setInjecting(true)
    setError(null)
    try {
      const res = await fetch('/api/lab/store/inject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: session.id, edits }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Inject failed')
      setSession(data)
      setArmed({ name: null, price: null, availability: null })
      void loadProducts() // refresh the grid to show the really-changed page values
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setInjecting(false)
    }
  }

  const reset = async () => {
    if (!session) return
    setInjecting(true)
    setError(null)
    try {
      const res = await fetch('/api/lab/store/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: session.id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Reset failed')
      setSession(data)
      void loadProducts()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setInjecting(false)
    }
  }

  /** Poll a session until it leaves `pending` statuses; streams updates to the UI. */
  const waitForStatus = async (id: string, done: string[], timeoutMs: number) => {
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      const res = await fetch(`/api/lab/store/session?id=${id}`, { cache: 'no-store' })
      if (res.ok) {
        const s = await res.json()
        setSession(s)
        if (done.includes(s.status)) return s
      }
      await new Promise((r) => setTimeout(r, 2500))
    }
    return null
  }

  /**
   * DEMO MODE — one click, zero operator input. Baseline from the live store,
   * genuinely rename the price class on the served page, then ride the real
   * Bright Data repair to its verdict. Built for judge demos: nothing scripted
   * except which line gets broken.
   */
  const runDemo = async () => {
    if (!pages.length || demoRunning) return
    setDemoRunning(true)
    setError(null)
    setArmed({ name: null, price: null, availability: null })
    try {
      const target = pages.find((p) => p.edits.length === 0) ?? pages[0]
      const startRes = await fetch('/api/lab/store/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: target.slug }),
      })
      let s = await startRes.json()
      if (!startRes.ok) throw new Error(s.error || 'Demo failed to start')
      setSession(s)

      s = await waitForStatus(s.id, ['READY', 'SESSION_FAILED'], 240_000)
      if (!s || s.status !== 'READY') throw new Error('Baseline never armed — check the terminal and retry')

      const injectRes = await fetch('/api/lab/store/inject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: s.id,
          // DELETE the price node — verified to genuinely kill extraction.
          // (Class renames don't: the AI collector re-reads page structure.)
          edits: [{ field: 'price', kind: 'REMOVE_NODE' }],
        }),
      })
      s = await injectRes.json()
      if (!injectRes.ok) throw new Error(s.error || 'Demo injection failed')
      setSession(s)

      // A real repair can take minutes — the terminal streams the whole way.
      await waitForStatus(s.id, ['RECOVERED', 'HEAL_FAILED', 'ANOMALY_DETECTED', 'HEALTHY_PASS', 'SESSION_FAILED'], 960_000)
      void loadProducts()
      void loadHistory()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setDemoRunning(false)
    }
  }

  const page = pages.find((p) => p.slug === session?.slug) ?? null
  const busy = starting || injecting || (!!session && ACTIVE.has(session.status))
  const meta = statusMeta(session?.status)

  const liveCardPrice = (() => {
    if (!session?.baseline) return null
    if (page) return { price: page.price, currency: page.currency }
    return { price: session.baseline.normalized.price, currency: session.baseline.normalized.currency }
  })()

  const verdict = (() => {
    if (!session) return null
    const base = session.baseline?.normalized.price
    switch (session.status) {
      case 'ANOMALY_DETECTED': {
        const now = session.healedPrice
        const pct = now != null && base ? (((now - base) / base) * 100).toFixed(2) : null
        return {
          cls: 'v-unverified',
          title: 'ANOMALY GATE — DISTRUSTED',
          lines: [
            pct !== null && Number(pct) < 0
              ? `The live page now says ₹${now?.toLocaleString('en-IN')} — a ${pct}% crash against the verified baseline of ₹${base?.toLocaleString('en-IN')}, inside the too-good-to-be-true band (−60%).`
              : pct !== null
                ? `The live page now says ₹${now?.toLocaleString('en-IN')} — a +${pct.replace('-', '')}% move against the verified baseline of ₹${base?.toLocaleString('en-IN')}, outside the +200% trust band.`
                : session.recoveryNote ?? 'Change flagged by the anomaly detector.',
            'PULSE will not publish this without human verification.',
          ],
          link: session.slug ? `/pulse_store/p/${session.slug}` : '/pulse_store',
          linkLabel: 'Open the live product and verify with your own eyes ↗',
        }
      }
      case 'RECOVERED':
        return {
          cls: 'v-recovered',
          title: 'HEALED — RECOVERED',
          lines: [
            session.recoveryNote ?? `Repaired collector re-read the live page → ₹${session.healedPrice?.toLocaleString('en-IN')} back inside the trust band.`,
            'Only after passing the same validation gate does PULSE publish again.',
          ],
          link: null,
          linkLabel: '',
        }
      case 'HEALTHY_PASS':
        return {
          cls: 'v-trusted',
          title: 'TRUSTED — PUBLISHED',
          lines: [
            `The edit stayed inside the plausibility band around the verified baseline — accepted automatically at ₹${session.healedPrice?.toLocaleString('en-IN')}.`,
            'Legitimate site updates never need healing.',
          ],
          link: null,
          linkLabel: '',
        }
      case 'HEAL_FAILED':
        return {
          cls: 'v-failed',
          title: 'NOT RECOVERED THIS ROUND',
          lines: ['Neither repair nor re-run produced data that passed validation.', 'Full trace persisted in healing_events — see the Observatory.'],
          link: null,
          linkLabel: '',
        }
      default:
        return null
    }
  })()

  const origLines = page ? renderFieldLines({ ...page, edits: [] }) : []
  const liveLines = page ? renderFieldLines(page) : []
  const pristineView = page ? resolveView({ ...page, edits: [] }) : null
  const liveView = page ? resolveView(page) : null

  /** What the real gate will think of one armed edit — computed per keystroke. */
  const adviceFor = (field: StoreField): EditAdvice | null => {
    const e = armed[field]
    if (!e || !session?.baseline) return null
    const b = session.baseline.normalized
    return adviseEdit(
      { ...e, to: e.kind === 'REMOVE_NODE' ? undefined : inputs[field] },
      { price: b.price, currency: b.currency, name: b.productName ?? page?.name ?? '', availability: b.availability }
    )
  }

  const ADVICE_ICON: Record<EditAdvice['level'], string> = {
    ok: '✓', caution: '⚠', danger: '⛔', reject: '✕',
  }
  const ADVICE_TITLE: Record<EditAdvice['level'], string> = {
    ok: 'WITHIN RULES', caution: 'HEADS UP', danger: 'THE GATE WILL REACT', reject: 'FIX BEFORE INJECT',
  }

  /** Advice across every armed edit, and whether the CTA should look dangerous. */
  const armedAdviceList = (['name', 'price', 'availability'] as StoreField[])
    .map(adviceFor)
    .filter((x): x is EditAdvice => !!x)
  const harshest = worstAdvice(armedAdviceList)
  const gateWillReact = !!harshest && (harshest.level === 'danger' || harshest.level === 'reject')

  return (
    <div className="sl-root">
      <div className="sl-bg" />
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {liveRun && (
        <div className="stay-banner" role="alert">
          <span className="ico">⚠</span>
          <span className="txt">
            <b>LIVE RUN IN PROGRESS — KEEP THIS TAB OPEN.</b> Don&apos;t refresh, close, or navigate away:
            this tab is driving Bright Data&apos;s repair step by step, and the verdict streams into the terminal below.
          </span>
          <span className="clock">{String(Math.floor(elapsed / 60)).padStart(2, '0')}:{String(elapsed % 60).padStart(2, '0')}</span>
        </div>
      )}

      <div className="sl-head">
        <div className="sl-eyebrow">| &nbsp;PULSE MART&nbsp; |</div>
        <h1 className="sl-title">Break Our Own Store.<br />Watch It Heal For Real.</h1>
        <p className="sl-sub">
          <b>PULSE Mart is our demo ecommerce</b> — built to showcase how PULSE works. The products below are real
          monitored items served from a live storefront. Open one, read its actual code lines on the left, rewrite them
          on the right, and <b>SAVE &amp; INJECT</b>: the storefront&apos;s HTML genuinely changes, Bright Data&apos;s collector
          re-scrapes it for real, and the terminal shows exactly what happened. Nothing here is simulated.
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 14 }}>
          <a className="sl-storelink" href="/pulse_store" target="_blank" rel="noreferrer">
            🛒 OPEN THE LIVE STOREFRONT ↗
          </a>
          <button
            className="sl-storelink"
            style={{ cursor: demoRunning || busy ? 'not-allowed' : 'pointer', opacity: demoRunning || busy ? 0.5 : 1 }}
            disabled={demoRunning || busy}
            onClick={() => void runDemo()}
          >
            {demoRunning ? '● DEMO RUNNING — WATCH THE TERMINAL' : '▶ RUN FULL DEMO (ONE CLICK)'}
          </button>
        </div>
      </div>

      {!session || session.status === 'READY' || session.status === 'SESSION_FAILED' ? (
        <>
          <h2 style={{ fontSize: 13, letterSpacing: 2, fontWeight: 700, color: 'rgba(255,255,255,0.55)', margin: '0 0 12px' }}>
            {session ? '← PICK ANY PRODUCT (OR RESTART) TO RUN AGAIN' : 'PICK A PRODUCT TO BREAK'}
          </h2>
          {pagesError && <div className="empty-note" style={{ marginBottom: 12 }}>⚠ {pagesError}</div>}
          {loadingPages ? (
            <div className="empty-note">Loading the storefront catalog…</div>
          ) : (
            <div className="sl-grid3">
              {pages.map((p) => (
                <div className="sl-prod" key={p.id}>
                  {p.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- remote retailer URLs
                    <img src={p.image_url} alt={p.name} />
                  ) : (
                    <div style={{ height: 150, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44, fontWeight: 800, color: 'rgba(255,255,255,0.2)', background: '#0a0c0d', borderRadius: 10 }}>
                      {(p.name.trim()[0] || '·').toUpperCase()}
                    </div>
                  )}
                  <div className="nm">{p.name}</div>
                  <div className="pr">₹{Number(p.price).toLocaleString('en-IN')}</div>
                  <div className="rv">store rev {p.revision} · {p.edits.length === 0 ? 'pristine markup' : `${p.edits.length} operator edit(s) applied`}</div>
                  <button className="sl-open" disabled={busy} onClick={() => void startSession(p.slug)}>
                    {starting ? 'Capturing baseline…' : 'Break this product →'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      ) : null}

      {error && (
        <div style={{ color: '#ff6b6b', fontSize: 13, background: 'rgba(255,59,59,0.08)', border: '1px solid rgba(255,59,59,0.3)', borderRadius: 9, padding: '10px 14px', marginBottom: 14 }}>
          ⚠ {error}
        </div>
      )}

      {session && page && session.baseline && (
        <>
          {/* MONITOR CARD — baseline vs what the collector scraped, side by side */}
          {(() => {
            const base = session.baseline.normalized
            const scraped = session.healedPrice
            const showDelta = TERMINAL.has(session.status) && scraped != null && scraped !== base.price
            const pct = showDelta ? (((scraped! - base.price) / base.price) * 100).toFixed(2) : null
            return (
              <div className="pv-card">
                <div>
                  <div className="pv-name">{base.productName}</div>
                  <div className="pv-delta">
                    BASELINE ₹{base.price.toLocaleString('en-IN')}
                    {showDelta ? (
                      <>
                        {' '}→ SCRAPED <b>₹{scraped!.toLocaleString('en-IN')}</b> ({Number(pct) > 0 ? '+' : ''}{pct}%)
                        <br />The number above is what the collector REALLY read off the live page.
                      </>
                    ) : (
                      <> · {base.availability.replaceAll('_', ' ')}</>
                    )}
                  </div>
                </div>
                <div className="pv-price">
                  {showDelta && <span className="pv-old">₹{base.price.toLocaleString('en-IN')}</span>}
                  ₹{(showDelta ? scraped! : base.price).toLocaleString('en-IN')}
                  <small> {(liveCardPrice?.currency ?? base.currency)}</small>
                </div>
                {meta && (
                  <div className="pv-status" style={{ color: meta.color }}>
                    <span className="dot" /> {meta.label}
                  </div>
                )}
                <PulseLine events={session.events.map((e: LabEvent) => ({ ts: Date.parse(e.ts) }))} />
              </div>
            )
          })()}

          {/* LIVE PROOF WINDOW — the edit is genuinely on the store right now */}
          {session.restoreAt && Date.parse(session.restoreAt) > Date.now() && (
            <div className="stay-banner proof" role="status">
              <span style={{ fontSize: 17 }}>🔎</span>
              <span className="txt">
                <b>LIVE PROOF WINDOW.</b> Your edit is really served on our storefront at this exact moment —
                open it in a new tab and check with your own eyes. It restores to pristine automatically.
              </span>
              <a className="sl-storelink" href={`/pulse_store/p/${session.slug}`} target="_blank" rel="noreferrer" style={{ marginTop: 0 }}>
                OPEN THE STORE ↗
              </a>
              <span className="clock">{Math.max(0, Math.ceil((Date.parse(session.restoreAt) - Date.now()) / 1000))}s</span>
            </div>
          )}

          {verdict && (
            <div className={`verdict ${verdict.cls}`}>
              <div className="verdict-title" style={{ color: verdict.cls === 'v-unverified' ? '#ffb84d' : verdict.cls === 'v-trusted' ? '#7dd3a8' : verdict.cls === 'v-recovered' ? '#2ee56b' : '#ff5c5c' }}>
                {verdict.title}
              </div>
              {verdict.lines.map((l, i) => (
                <div className="verdict-line" key={i}>{l}</div>
              ))}
              {verdict.link && (
                <div className="verdict-line" style={{ marginTop: 8 }}>
                  <a href={verdict.link} target="_blank" rel="noreferrer">{verdict.linkLabel}</a>
                </div>
              )}
            </div>
          )}

          {/* LIVE HEALING RAIL — every lit stage is real pipeline state */}
          {stageIndex >= 0 && (
            <div className="stages" aria-label="healing pipeline progress">
              {(['BASELINE', 'INJECT', 'DETECT', 'REPAIR', 'GATE', 'VERIFY', 'VERDICT'] as const).map((name, i) => {
                const st = i < stageIndex ? 'done' : i === stageIndex ? 'active' : ''
                const terminal = session.status !== 'HEALING' && session.status !== 'RUNNING' && session.status !== 'CAPTURING_BASELINE'
                return (
                  <Fragment key={name}>
                    {i > 0 && <span className={`stage-link${st === 'active' ? ' active' : ''}${st === 'done' ? ' done' : ''}`} />}
                    <div className={`stage${st ? ` ${st}` : ''}`}>
                      <div className="stage-dot">{st === 'done' ? '✓' : terminal && i === 6 ? (session.status === 'RECOVERED' || session.status === 'HEALTHY_PASS' ? '✓' : '!') : ''}</div>
                      <div className="stage-name">{name}</div>
                    </div>
                  </Fragment>
                )
              })}
            </div>
          )}

          {/* BIG HEALING VISUAL — while Bright Data's repair job runs server-side */}
          {session.status === 'HEALING' && (
            <div className="heal-visual">
              <div className="rings"><i /><i /><i /><span className="core" /></div>
              <div className="hv-copy">
                <div className="hv-title">
                  {session.healJob?.phase === 'verifying'
                    ? 'Verifying the repaired collector against the live page…'
                    : session.healJob?.phase === 'gate_approved'
                      ? 'Repair accepted — preparing verification re-run…'
                      : 'Bright Data is regenerating the collector…'}
                </div>
                <div className="hv-sub">
                  The AI repair runs <b>inside Bright Data</b> — planner reads the changed page, rewrites the extraction,
                  and it must pass our validation gate before anything is published. Typical run: <b>1–10 minutes</b>.
                </div>
              </div>
            </div>
          )}

          <div className="panels">
            {/* LEFT — ORIGINAL CARD + CODE */}
            <div className="panel">
              <div className="panel-head">
                <span className="panel-tag">ORIGINAL · WHAT THE COLLECTOR LEARNED</span>
              </div>
              {pristineView && page && (
                <MiniCard v={resolveView({ ...page, edits: [] })} page={{ ...page, edits: [], revision: 1 }} />
              )}
              {origLines.map((l, i) => (
                <div className="code-line orig" key={l.field}>
                  <span className="ln">{String(i + 1).padStart(2, '0')}</span>
                  <span className="lbl">{FIELD_LABEL[l.field]}</span>
                  <span dangerouslySetInnerHTML={{ __html: l.html }} />
                </div>
              ))}
              <div className="empty-note" style={{ marginTop: 10 }}>
                This card and markup are the pristine template — the exact bytes the collector was verified against.
              </div>
            </div>

            {/* RIGHT — LIVE CARD + EDITABLE CODE */}
            <div className="panel">
              <div className="panel-head">
                <span className="panel-tag">LIVE · WHAT IS SERVED RIGHT NOW</span>
                <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 9.5, letterSpacing: 1, color: '#7dd3a8' }}>SERVED NOW · REV {page.revision}</span>
              </div>
              {liveView && <MiniCard v={liveView} page={page} />}
              {liveLines.map((l, i) => {
                const changed = l.html !== origLines[i]?.html
                const a = armed[l.field]
                return (
                  <div className={`code-line live${changed ? ' changed' : ''}`} key={l.field}>
                    <span className="ln">{String(i + 1).padStart(2, '0')}</span>
                    <span className="lbl">{FIELD_LABEL[l.field]}{changed ? ' · EDITED' : ''}</span>
                    <span dangerouslySetInnerHTML={{ __html: l.html }} />
                    {!busy && !l.html.includes('<!-- removed -->') && (
                      <span className="cl-actions">
                        <button className={`mini-btn${a?.kind === 'VALUE_CHANGE' ? ' sel' : ''}`} onClick={() => arm(l.field, 'VALUE_CHANGE', l.field === 'price' ? String(page.price) : '')}>EDIT VALUE</button>
                        <button className={`mini-btn${a?.kind === 'CLASS_RENAME' ? ' sel' : ''}`} onClick={() => arm(l.field, 'CLASS_RENAME', '')}>RENAME CLASS</button>
                        <button className={`mini-btn${a?.kind === 'REMOVE_NODE' ? ' sel' : ''}`} onClick={() => arm(l.field, 'REMOVE_NODE', '')}>✕ REMOVE</button>
                      </span>
                    )}
                    {a && !busy && (
                      <div style={{ marginTop: 8 }}>
                        {a.kind === 'VALUE_CHANGE' && (
                          <input
                            className="mini-input"
                            placeholder={l.field === 'price' ? 'new price e.g. 40000 or 3' : `new ${FIELD_LABEL[l.field]}`}
                            value={inputs[l.field]}
                            onChange={(e) => setInputs((s) => ({ ...s, [l.field]: e.target.value }))}
                          />
                        )}
                        {a.kind === 'CLASS_RENAME' && (
                          <input
                            className="mini-input"
                            placeholder="new class name e.g. price--legacy"
                            value={inputs[l.field]}
                            onChange={(e) => setInputs((s) => ({ ...s, [l.field]: e.target.value }))}
                          />
                        )}
                    {a.kind === 'REMOVE_NODE' && <span className="pending-desc" style={{ marginTop: 0 }}>element will be removed from the live page</span>}
                      {(() => {
                        const adv = adviceFor(l.field)
                        if (!adv) return null
                        return (
                          <div className={`advise-chip ${adv.level}`}>
                            <b><span className="adv-icon">{ADVICE_ICON[adv.level]}</span>{ADVICE_TITLE[adv.level]}</b>
                            {adv.headline}
                            {adv.detail && <span className="adv-detail">{adv.detail}</span>}
                          </div>
                        )
                      })()}
                    </div>
                  )}
                )
                  </div>
                )
              })}
              {(() => {
                const edits = collectEdits()
                if (!edits) return null
                return <div className="pending-desc">ARMED → {edits.map((e) => `${e.kind === 'REMOVE_NODE' ? 'remove' : e.kind === 'CLASS_RENAME' ? `rename class of` : 'rewrite'} ${FIELD_LABEL[e.field]}${e.to ? ` to "${e.to}"` : ''}`).join(' · ')}</div>
              })()}
              {harshest && harshest.level !== 'ok' && (
                <div className={`advise-chip ${harshest.level}`} style={{ marginTop: 10 }}>
                  <b><span className="adv-icon">{ADVICE_ICON[harshest.level]}</span>{ADVICE_TITLE[harshest.level]}</b>
                  {armedAdviceList
                    .filter((x) => x.level !== 'ok')
                    .map((x, i) => (
                      <span key={i} style={{ display: 'block' }}>· {x.headline}</span>
                    ))}
                </div>
              )}
              <button className={`inject-btn${gateWillReact ? ' hot' : ''}`} disabled={busy || !collectEdits()} onClick={() => void inject()}>
                {injecting ? 'Publishing…' : session.status === 'HEALING' ? 'Bright Data healing in progress…' : gateWillReact ? 'SAVE & INJECT ▸ (REALITY DECIDES)' : 'SAVE & INJECT ▸'}
              </button>
              <button
                className="reset-btn"
                disabled={starting || injecting || (!!session && ACTIVE.has(session.status))}
                onClick={() => void reset()}
              >
                {session.restoreAt ? 'END PROOF WINDOW · RESTORE PRISTINE STORE' : 'RESTORE PRISTINE STORE'}
              </button>
            </div>

            {/* TERMINAL */}
            <div className="panel term-panel">
              <div className="panel-head">
                <span className="panel-tag">EXECUTION TERMINAL</span>
                {!!session && <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 9.5, letterSpacing: 1, color: '#7dd3a8' }}>{session.events.length} EVENTS</span>}
              </div>
              <div className="term" ref={traceRef}>
                {session.events.map((ev: LabEvent, i: number) => (
                  <div className="ev" key={i}>
                    <span className="ev-ts">{new Date(ev.ts).toLocaleTimeString()}</span>
                    <span className="ev-phase" style={{ color: LEVEL_COLOR[ev.level] }}>{ev.phase}</span>
                    <span className="ev-msg" style={{ color: ev.level === 'error' ? '#ff8585' : undefined }}>{ev.message}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {history.length > 0 && (
        <>
          <h2 style={{ fontSize: 13, letterSpacing: 2, fontWeight: 700, color: 'rgba(255,255,255,0.55)', margin: '18px 0 10px' }}>RECENT RUNS · SAVED ON REFRESH</h2>
          <div className="hist-strip">
            {history.map((h) => (
              <div
                className="hist-chip"
                key={h.id}
                title="Click to reopen this run"
                onClick={() => { fetch(`/api/lab/store/session?id=${h.id}`).then((r) => (r.ok ? r.json() : null)).then((d) => d && setSession(d)).catch(() => {}) }}
              >
                <span className="st" style={{ color: h.status === 'RECOVERED' ? '#2ee56b' : h.status === 'ANOMALY_DETECTED' ? '#ffb84d' : h.status.includes('FAIL') ? '#ff5c5c' : 'inherit' }}>
                  {h.status.replaceAll('_', ' ')}
                </span>
                <br />
                {h.label.replace('RESILIENCE-LAB · ', '')} · {new Date(h.createdAt).toLocaleTimeString()}
                {h.healedPrice != null && <> · ₹{h.healedPrice.toLocaleString('en-IN')}</>}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
