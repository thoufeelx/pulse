'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import DriftWall from '@/components/pulse/drift-wall'

const REVEAL_AT = 0.385
const HIDE_AT = 0.555
const SECOND_REVEAL_AT = 0.6
const SECOND_HIDE_AT = 0.815
const TITLE_FADE_IN_START = 0.02
const TITLE_FADE_IN_END = 0.3
const TITLE_FADE_OUT_START = 0.32
const TITLE_FADE_OUT_END = 0.378
const BOX_REVEAL_AT = 0.82
const BOX_EXIT_AT = 0.905
const BOX_NEXT_AT = 0.95
const BOX_DISMISS_AT = 0.975

const SUGGESTED_SEARCHES = [
  'Samsung Galaxy S26 Ultra',
  'iPhone 17 Pro',
  'Sony WH-1000XM6',
  'PS5 Slim',
  'MacBook Air M4',
  'AirPods Pro 3',
]

const HOW_STEPS = [
  {
    title: 'Search',
    desc: 'Type any product in plain words — PULSE fans out across Amazon, Flipkart and the open web, surfacing live listings in seconds.',
  },
  {
    title: 'Monitor',
    desc: 'Click Monitor. PULSE locks onto the exact listing with its own dedicated Bright Data collector and captures the first verified price.',
  },
  {
    title: 'Detect',
    desc: 'The web changes constantly — layouts shift, selectors die. Every run is checked against a strict schema plus anomaly rules before it counts.',
  },
  {
    title: 'Heal',
    desc: 'When validation fails, PULSE calls Bright Data\'s healing workflow: the collector rebuilds its extraction path, re-runs, and re-validates — automatically.',
  },
  {
    title: 'Trust',
    desc: 'Only verified observations reach your charts and alerts. Every break, heal and recovery is on record in the Healing Observatory.',
  },
]

const WALL_IMAGES = [
  '/wall/tile-01.webp',
  '/wall/tile-02.webp',
  '/wall/tile-03.png',
  '/wall/tile-04.jpg',
  '/wall/tile-05.jpg',
  '/wall/tile-06.jpg',
  '/wall/tile-07.jpg',
  '/wall/tile-08.jpg',
  '/wall/tile-09.jpg',
  '/wall/tile-10.jpg',
  '/wall/tile-11.jpg',
  '/wall/tile-12.webp',
  '/wall/tile-13.webp',
  '/wall/tile-14.jpg',
  '/wall/tile-15.webp',
]

const WALL_ITEMS = WALL_IMAGES.map((image, i) => ({
  image,
  title: `Tracked product ${i + 1}`,
}))

const CSS = `
*{box-sizing:border-box; margin:0; padding:0;}
:root{
  --ph-text:#fff;
  --ph-muted:rgba(255,255,255,0.6);
  --ph-red:#ff3b3b;
  --ph-red-dim:#6e1f1f;
  --ph-green:#2ee56b;
  --ph-hair:rgba(244,246,242,0.12);
}
.ph-card{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:clamp(40px,4vw,64px) clamp(48px,5vw,110px) clamp(26px,2vw,40px);}
.ph-header{display:flex;align-items:center;justify-content:space-between;position:relative;z-index:10;}
.ph-logo{display:flex;align-items:center;gap:8px;font-family:var(--font-poppins),'Poppins',sans-serif;font-weight:700;font-size:clamp(15px,1.1vw,24px);letter-spacing:.5px;color:var(--ph-text);cursor:pointer;pointer-events:auto;transition:opacity .2s;}
.ph-logo:hover{opacity:.7;}
.ph-logo .mark{width:clamp(20px,1.4vw,28px);height:clamp(20px,1.4vw,28px);border:1.5px solid var(--ph-text);border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:clamp(10px,0.7vw,13px);}
.ph-logo .dna{color:var(--ph-muted);font-weight:500;margin-left:-2px;}
.ph-contact{display:flex;align-items:center;gap:10px;background:rgba(244,246,242,0.06);border:1px solid var(--ph-hair);padding:clamp(5px,0.4vw,8px) clamp(5px,0.4vw,8px) clamp(5px,0.4vw,8px) clamp(14px,1vw,22px);border-radius:30px;font-size:clamp(12.5px,0.9vw,17px);color:var(--ph-text);cursor:pointer;pointer-events:auto;transition:background .35s cubic-bezier(.22,1,.36,1),border-color .35s cubic-bezier(.22,1,.36,1),box-shadow .35s cubic-bezier(.22,1,.36,1),transform .25s cubic-bezier(.22,1,.36,1);}
.ph-contact:hover{background:rgba(255,59,59,0.12);border-color:rgba(255,59,59,0.5);box-shadow:0 0 20px rgba(255,59,59,0.28);transform:translateY(-2px);}
.ph-contact:active{transform:translateY(0) scale(.97);}
.ph-contact .dot{width:clamp(26px,1.6vw,32px);height:clamp(26px,1.6vw,32px);background:var(--ph-red);border-radius:50%;display:flex;align-items:center;justify-content:center;color:#08120a;font-size:clamp(13px,0.8vw,16px);transition:transform .4s cubic-bezier(.22,1,.36,1);}
.ph-contact:hover .dot{transform:rotate(45deg);}
.ph-nav{display:flex;align-items:center;gap:clamp(22px,2vw,42px);font-size:clamp(12.5px,0.9vw,17px);color:var(--ph-text);position:absolute;left:50%;transform:translateX(-50%);}
.ph-nav span{cursor:pointer;pointer-events:auto;position:relative;padding:4px 2px;color:var(--ph-text);transition:color .35s cubic-bezier(.22,1,.36,1);}
.ph-nav span::after{content:"";position:absolute;left:0;bottom:-2px;width:100%;height:1.5px;background:var(--ph-red);transform:scaleX(0);transform-origin:right;transition:transform .4s cubic-bezier(.22,1,.36,1);}
.ph-nav span:hover::after,.ph-nav span:active::after{transform:scaleX(1);transform-origin:left;}
.ph-nav span:hover,.ph-nav span:active{color:var(--ph-red);}
.ph-nav span:focus-visible{outline:none;color:var(--ph-red);}
.ph-nav span:focus-visible::after{transform:scaleX(1);transform-origin:left;}
.ph-main{position:relative;z-index:5;display:flex;flex-direction:column;flex:1;}
.ph-bg{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;}
.ph-bg span{position:absolute;color:var(--ph-red);font-family:var(--font-poppins),'Poppins',sans-serif;opacity:.18;display:block;animation:ph-drift 7s ease-in-out infinite;}
.ph-bg .ring{border:1.5px solid var(--ph-red);border-radius:50%;opacity:.16;}
@keyframes ph-drift{0%,100%{transform:translateY(0) rotate(0);opacity:.12;}50%{transform:translateY(-18px) rotate(12deg);opacity:.32;}}
@keyframes ph-drift-slow{0%,100%{transform:translateY(0) scale(1);opacity:.10;}50%{transform:translateY(14px) scale(1.08);opacity:.26;}}
.ph-eyebrow{font-size:clamp(10.5px,0.8vw,14px);letter-spacing:clamp(2.5px,0.2vw,4px);color:var(--ph-muted);border-top:1px solid var(--ph-hair);border-bottom:1px solid var(--ph-hair);display:inline-block;padding:clamp(5px,0.4vw,8px) 0;margin-bottom:clamp(30px,2.5vw,44px);}
.ph-eyebrow-red{font-size:clamp(10.5px,0.8vw,14px);letter-spacing:clamp(2.5px,0.2vw,4px);color:var(--ph-red);border-top:1px solid var(--ph-red);border-bottom:1px solid var(--ph-red);display:inline-block;padding:clamp(5px,0.4vw,8px) 0;margin-bottom:clamp(24px,2vw,32px);}
.ph-eyebrow-green{font-size:clamp(10.5px,0.8vw,14px);letter-spacing:clamp(2.5px,0.2vw,4px);color:var(--ph-green);border-top:1px solid rgba(46,229,107,0.55);border-bottom:1px solid rgba(46,229,107,0.55);display:inline-block;padding:clamp(5px,0.4vw,8px) 0;margin-bottom:clamp(24px,2vw,32px);}
.ph-eyebrow-grey{font-size:clamp(10.5px,0.8vw,14px);letter-spacing:clamp(2.5px,0.2vw,4px);color:rgba(255,255,255,0.45);border-top:1px solid rgba(255,255,255,0.25);border-bottom:1px solid rgba(255,255,255,0.25);display:inline-block;padding:clamp(5px,0.4vw,8px) 0;margin-bottom:clamp(24px,2vw,32px);}
.ph-verify{margin-top:clamp(36px,6vh,72px);text-align:center;}
.ph-verify .ph-eyebrow-green{margin-bottom:0;}
.ph-verify-checks{display:flex;justify-content:center;flex-wrap:wrap;gap:clamp(18px,2.5vw,40px);margin-top:16px;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:12px;letter-spacing:.22em;color:rgba(125,211,168,.85);}
/* Broken extraction panel — THE PROBLEM right column */
.ph-break-panel{
  font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;
  font-size:clamp(10.5px,0.78vw,13px);
  line-height:1.7;
  color:var(--ph-muted);
  border:1px solid var(--ph-hair);
  background:rgba(255,59,59,0.04);
  padding:clamp(14px,1.2vw,22px) clamp(16px,1.4vw,26px);
  min-width:clamp(240px,24vw,400px);
}
.ph-break-panel .bp-title{font-size:clamp(9.5px,0.68vw,11px);letter-spacing:clamp(2px,0.18vw,3.5px);color:var(--ph-red);margin-bottom:clamp(8px,0.8vw,14px);display:flex;align-items:center;gap:8px;}
.ph-break-panel .bp-dot{width:6px;height:6px;border-radius:50%;background:var(--ph-red);animation:bp-blink 1.1s ease-in-out infinite;}
@keyframes bp-blink{0%,100%{opacity:1;}50%{opacity:.25;}}
.ph-break-panel .bp-row{display:flex;justify-content:space-between;gap:18px;border-bottom:1px dashed rgba(255,255,255,0.08);padding:3px 0;}
.ph-break-panel .bp-row:last-child{border-bottom:none;}
.ph-break-panel .bp-bad{color:var(--ph-red);}
/* Bridge line between problem and solution chapters */
.ph-bridge{
  position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);
  pointer-events:none;
}
.ph-bridge-cols{
  display:flex;justify-content:space-between;align-items:flex-start;
  width:100%;
  padding:0 clamp(24px,5vw,88px);
}
.ph-bridge-col{display:flex;flex-direction:column;text-align:left;}
.ph-bridge-col.right{text-align:right;}
.ph-bridge span{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:700;
  font-size:clamp(30px,4.4vw,80px);
  line-height:1.06;
  letter-spacing:-0.5px;
  color:var(--ph-text);
  text-transform:uppercase;
}
.ph-bridge span.dim{color:rgba(255,255,255,.32);}
.ph-bridge span.accent{color:#ff1a1a;}
.ph-headline-sub{font-family:var(--font-inter),'Inter',sans-serif;font-size:clamp(13px,1vw,17px);line-height:1.7;color:var(--ph-muted);font-weight:400;max-width:clamp(220px,22vw,400px);margin-top:clamp(16px,1.5vw,24px);letter-spacing:0;text-align:left;}
.ph-hero-row{display:flex;align-items:flex-end;justify-content:space-between;gap:clamp(30px,3vw,60px);}
.ph-section{position:absolute;left:0;right:0;top:50%;transform:translateY(calc(-50% + 40px));}
.ph-section-upper{position:absolute;left:0;right:0;top:50%;transform:translateY(calc(-50% - 30px));}
.ph-headline{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:400;
  font-size: clamp(48px, 6.5vw, 144px);
  line-height:1.05;
  letter-spacing:-1px;
  color:var(--ph-text);
}
.ph-headline-right{text-align:left;}
.ph-headline-sm{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:400;
  font-size: clamp(20px, 2.2vw, 38px);
  line-height:1.2;
  letter-spacing:-0.3px;
  color:var(--ph-text);
}
.ph-cta-row{margin-top:clamp(46px,4vw,64px);}
.ph-cta{display:inline-flex;align-items:center;gap:clamp(12px,1vw,18px);background:var(--ph-text);color:#0c0f0d;padding:clamp(5px,0.4vw,8px) clamp(5px,0.4vw,8px) clamp(5px,0.4vw,8px) clamp(20px,1.4vw,30px);border-radius:30px;font-size:clamp(13px,0.9vw,18px);font-weight:500;cursor:pointer;pointer-events:auto;border:none;transition:background .35s cubic-bezier(.22,1,.36,1),box-shadow .35s cubic-bezier(.22,1,.36,1),transform .25s cubic-bezier(.22,1,.36,1);}
.ph-cta:hover{background:var(--ph-red);color:#fff;box-shadow:0 0 26px rgba(255,59,59,0.45);transform:translateY(-2px);}
.ph-cta:active{transform:translateY(0) scale(.97);}
.ph-cta .dot{width:clamp(28px,1.8vw,36px);height:clamp(28px,1.8vw,36px);background:var(--ph-red);border-radius:50%;display:flex;align-items:center;justify-content:center;color:#08120a;font-size:clamp(14px,0.9vw,18px);transition:transform .4s cubic-bezier(.22,1,.36,1),background .35s cubic-bezier(.22,1,.36,1);}
.ph-cta:hover .dot{background:#fff;color:var(--ph-red);transform:rotate(45deg);}
.ph-footer{display:flex;align-items:center;justify-content:space-between;position:fixed;bottom:0;left:0;right:0;z-index:25;padding:0 clamp(48px,5vw,110px) clamp(26px,2vw,40px);}
.ph-scroll{font-size:clamp(11.5px,0.7vw,14px);color:var(--ph-muted);display:flex;align-items:center;gap:8px;}
.ph-title{
  position:fixed;
  inset:0;
  z-index:15;
  display:flex;
  align-items:center;
  justify-content:center;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:700;
  font-size:clamp(100px,15vw,280px);
  letter-spacing:clamp(6px,1.2vw,24px);
  color:var(--ph-text);
  text-transform:uppercase;
  pointer-events:none;
  transition:opacity .25s linear;
}
.ph-reveal{opacity:0;transform:translateY(26px);transition:opacity .8s cubic-bezier(.22,1,.36,1),transform .8s cubic-bezier(.22,1,.36,1);}
.ph-reveal.show{opacity:1;transform:translateY(0);}
/* DETECT / HEAL feature columns (desktop) — width lives here, not inline, so
   the mobile system can restructure them freely. */
.ph-feat{width:clamp(220px,22vw,400px);}

/* HOW IT WORKS closing chapter */
.ph-how{
  position:fixed;
  inset:0.3in;
  z-index:9;
  background:#000;
  border:1px solid rgba(255,255,255,0.08);
  border-radius:clamp(12px,2vw,24px);
  display:flex;
  align-items:center;
  justify-content:center;
  transform:translateY(105%);
  transition:transform .9s cubic-bezier(.22,1,.36,1);
  pointer-events:none;
  overflow:hidden;
}
.ph-how.show,.ph-how.exit,.ph-how.next{transform:translateY(0);}
.ph-how.next{transition-duration:.45s;}
.ph-how.dismiss{transform:translateY(-115%); transition-duration:1.2s; transition-timing-function:cubic-bezier(.22,1,.36,1);}
.ph-how-inner{
  width:100%;
  padding:clamp(32px,4vw,72px);
  display:flex;
  flex-direction:row;
  align-items:center;
  justify-content:space-between;
}
.ph-how-left{flex:1;}
.ph-how-word{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:700;
  font-size:clamp(56px,8.5vw,160px);
  line-height:.95;
  letter-spacing:-0.02em;
  text-transform:uppercase;
  color:#fff;
  margin:0;
  transform:translateX(-130%) perspective(900px) rotateY(24deg);
  opacity:0;
  transition:transform .6s cubic-bezier(.22,1,.36,1), opacity .5s ease;
}
.ph-how.show .ph-how-word{transform:translateX(0) perspective(900px) rotateY(0deg); opacity:1; transition-delay:.05s;}
.ph-how.exit .ph-how-word,.ph-how.next .ph-how-word{transform:translateX(-130%) perspective(900px) rotateY(24deg); opacity:0;}
.ph-how-word .red{color:#ff1a1a;}
.ph-how-right{flex:0 0 auto; width:clamp(340px,40vw,540px); display:flex; flex-direction:column; gap:clamp(12px,1.2vw,16px); padding:clamp(28px,4vw,64px) 0; transform:translateX(130%); opacity:0; transition:transform .6s cubic-bezier(.22,1,.36,1), opacity .5s ease; perspective:1000px;}
.ph-how.show .ph-how-right{transform:translateX(0); opacity:1; transition-delay:.12s;}
.ph-how.exit .ph-how-right,.ph-how.next .ph-how-right{transform:translateX(130%); opacity:0; visibility:hidden;}
.ph-how-step{display:flex; gap:clamp(10px,1vw,16px); opacity:0; transform:translateY(14px); transition:opacity .5s cubic-bezier(.22,1,.36,1), transform .5s cubic-bezier(.22,1,.36,1);}
.ph-how.show .ph-how-step{opacity:.16; transform:translateY(10px);}
.ph-how.show .ph-how-step.seen{opacity:.55; transform:translateY(0);}
.ph-how.show .ph-how-step.cur{opacity:1; transform:translateY(0) translateZ(28px);}
.ph-how.show .ph-how-step.cur .num{color:var(--ph-green); text-shadow:0 0 14px rgba(46,229,107,.65);}
.ph-how-step .num{
  flex:none;
  font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;
  font-size:11px;
  font-weight:600;
  color:var(--ph-red);
  padding-top:3px;
}
.ph-how-step h3{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:600;
  font-size:clamp(13.5px,1vw,16px);
  color:#fff;
  margin:0 0 3px;
}
.ph-how-step p{
  font-family:var(--font-inter),'Inter',sans-serif;
  font-size:clamp(11.5px,0.78vw,13px);
  line-height:1.5;
  color:rgba(255,255,255,0.62);
  margin:0;
  max-width:44ch;
}
.ph-how-next{
  position:absolute;
  inset:0;
  display:flex;
  align-items:center;
  justify-content:center;
  pointer-events:none;
}
.ph-how-next-wall{position:absolute; inset:0;}
.ph-how-next-stack{
  position:relative;
  z-index:1;
  display:flex;
  flex-direction:column;
  align-items:center;
  text-align:center;
}
.ph-how-next-text{
  position:relative;
  z-index:1;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:700;
  font-size:clamp(48px,8vw,140px);
  text-transform:uppercase;
  color:#fff;
  text-shadow:0 0 40px rgba(0,0,0,0.9);
}
.ph-how-next-sub{
  display:block;
  margin-top:14px;
  font-family:var(--font-inter),'Inter',sans-serif;
  font-size:clamp(11px,0.95vw,16px);
  letter-spacing:.3em;
  text-transform:uppercase;
  color:rgba(255,255,255,.58);
}
@media (max-width:720px){
  /* (HIW mobile geometry lives in the consolidated mobile system below) */
}
@media (prefers-reduced-motion: reduce){
  .ph-how{transition:none; transform:none;}
  .ph-how.dismiss{transform:translateY(-115%);}
  .ph-how-word,.ph-how-right,.ph-how-step{transition:none; transform:none; opacity:1;}
  .ph-how.exit .ph-how-word,.ph-how.next .ph-how-word,.ph-how.exit .ph-how-right,.ph-how.next .ph-how-right{opacity:0; visibility:hidden;}
}

/* Final frame overlay — instant, no fade */
.ph-final{
  position:fixed;  inset:0;
  z-index:8;
  background:#000;
  overflow:hidden;
  pointer-events:none;
}
.ph-final img{
  width:100%;
  height:100%;
  object-fit:cover;
  object-position:center;
  display:block;
}
.ph-final-bar{
  position:absolute;
  left:50%;
  bottom:clamp(48px,9vh,120px);
  transform:translateX(-50%);
  display:flex;
  flex-direction:column;
  align-items:center;
  gap:clamp(14px,1.6vw,22px);
  width:min(680px,88vw);
  z-index:2;
  pointer-events:auto;
}
.ph-final-title{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:700;
  font-size:clamp(64px,10vw,190px);
  letter-spacing:clamp(6px,1.2vw,24px);
  color:#fff;
  text-transform:uppercase;
  line-height:1;
  text-shadow:0 0 80px rgba(255,59,59,0.3);
  user-select:none;
  margin-bottom:clamp(20px,3vh,44px);
}
.ph-final-title .red{color:var(--ph-red);}
.ph-search{
  position:relative;
  width:100%;
  display:flex;
  align-items:center;
  background:rgba(8,8,10,0.62);
  border:1px solid rgba(255,255,255,0.14);
  border-radius:999px;
  padding:clamp(10px,0.9vw,14px) clamp(14px,1.4vw,20px);
  backdrop-filter:blur(18px);
  -webkit-backdrop-filter:blur(18px);
  box-shadow:0 20px 60px -20px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.08);
  transition:border-color .35s cubic-bezier(.22,1,.36,1), box-shadow .35s cubic-bezier(.22,1,.36,1);
}
.ph-search:focus-within{
  border-color:rgba(255,59,59,0.55);
  box-shadow:0 20px 70px -18px rgba(0,0,0,0.85), 0 0 0 4px rgba(255,59,59,0.12), inset 0 1px 0 rgba(255,255,255,0.1);
}
.ph-search .ph-search-icon{
  flex:none;
  width:clamp(30px,2.4vw,40px);
  height:clamp(30px,2.4vw,40px);
  border-radius:50%;
  background:linear-gradient(135deg,#ff3b3b,#ff1a1a);
  display:flex;
  align-items:center;
  justify-content:center;
  color:#fff;
  font-size:clamp(13px,1vw,16px);
  box-shadow:0 0 24px rgba(255,59,59,0.45);
}
.ph-search input{
  flex:1;
  min-width:0;
  background:transparent;
  border:none;
  outline:none;
  color:#fff;
  font-family:var(--font-inter),'Inter',sans-serif;
  font-size:clamp(14px,1.1vw,18px);
  font-weight:400;
  padding:0 clamp(10px,1vw,14px);
}
.ph-search input::placeholder{color:rgba(255,255,255,0.38);}
.ph-search .ph-search-go{
  flex:none;
  display:flex;
  align-items:center;
  gap:6px;
  background:rgba(255,255,255,0.08);
  border:1px solid rgba(255,255,255,0.14);
  border-radius:999px;
  color:#fff;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-size:clamp(12px,0.85vw,14px);
  font-weight:600;
  letter-spacing:.3px;
  padding:clamp(8px,0.7vw,11px) clamp(14px,1.2vw,20px);
  cursor:pointer;
  transition:background .3s cubic-bezier(.22,1,.36,1), border-color .3s cubic-bezier(.22,1,.36,1), transform .2s;
}
.ph-search .ph-search-go:hover{
  background:var(--ph-red);
  border-color:var(--ph-red);
  box-shadow:0 0 28px rgba(255,59,59,0.45);
  transform:translateY(-1px);
}
.ph-search .ph-search-go:active{transform:translateY(0) scale(.96);}
.ph-trust-ticker{
  font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;
  font-size:clamp(10px,0.75vw,12px);
  letter-spacing:.22em;
  color:rgba(125,211,168,.9);
  border:1px solid rgba(125,211,168,0.3);
  background:rgba(125,211,168,0.06);
  border-radius:999px;
  padding:8px 18px;
}
.ph-search-hint{
  font-family:var(--font-inter),'Inter',sans-serif;
  font-size:clamp(11px,0.8vw,13px);
  letter-spacing:.04em;
  text-transform:uppercase;
  color:rgba(255,255,255,0.5);
}
.ph-search-chips{
  display:flex;
  flex-wrap:wrap;
  justify-content:center;
  gap:clamp(6px,0.7vw,10px);
}
.ph-search-chip{
  font-family:var(--font-inter),'Inter',sans-serif;
  font-size:clamp(11px,0.78vw,13px);
  color:rgba(255,255,255,0.66);
  background:rgba(255,255,255,0.05);
  border:1px solid rgba(255,255,255,0.12);
  border-radius:999px;
  padding:clamp(5px,0.5vw,8px) clamp(11px,1vw,16px);
  cursor:pointer;
  transition:background .3s cubic-bezier(.22,1,.36,1), color .3s cubic-bezier(.22,1,.36,1), border-color .3s cubic-bezier(.22,1,.36,1);
}
.ph-search-chip:hover{
  background:rgba(255,59,59,0.14);
  border-color:rgba(255,59,59,0.5);
  color:#fff;
}

/* Search bar heartbeat — the PULSE in the product */
.ph-final .ph-search{animation:ph-search-beat 3.2s ease-in-out infinite;}
@keyframes ph-search-beat{
  0%,100%{box-shadow:0 0 0 rgba(255,59,59,0), inset 0 0 0 rgba(255,59,59,0);}
  42%{box-shadow:0 0 26px rgba(255,59,59,0.16), inset 0 0 0 rgba(255,59,59,0);}
  50%{box-shadow:0 0 38px rgba(255,59,59,0.24), inset 0 0 18px rgba(255,59,59,0.05);}
  58%{box-shadow:0 0 26px rgba(255,59,59,0.16), inset 0 0 0 rgba(255,59,59,0);}
}
@media (prefers-reduced-motion: reduce){
  .ph-final .ph-search{animation:none;}
}

/* ============================================================
   MOBILE — purpose-built layouts, not a PC squeeze.
   Portrait phones get their own type scale, a single-column
   editorial rhythm, stacked feature cards with colored rails,
   and touch-sized targets. The desktop cinematic is untouched:
   every rule here lives inside max-width queries.
   ============================================================ */
@media (max-width:720px){
  /* Chrome: compact bar, tap-friendly Start pill, no nav crowd */
  .ph-card{padding:16px 18px 20px;}
  .ph-header{gap:10px;}
  .ph-nav{display:none;}
  .ph-logo{font-size:15px;gap:7px;}
  .ph-logo .mark{width:20px;height:20px;font-size:10px;}
  .ph-contact{font-size:12px;padding:4px 4px 4px 12px;}
  .ph-contact .dot{width:24px;height:24px;font-size:12px;}
  .ph-footer{padding:0 18px 14px;}
  .ph-scroll{font-size:10.5px;}

  /* Watermark title scales to the screen instead of clipping past it */
  .ph-title{font-size:min(26vw,110px);letter-spacing:.06em;}

  /* Eyebrows become compact chips */
  .ph-eyebrow,.ph-eyebrow-grey,.ph-eyebrow-red,.ph-eyebrow-green{
    font-size:9.5px;letter-spacing:2.2px;padding:5px 0;margin-bottom:16px;
  }

  /* HERO — one column, headline first, readout card below */
  .ph-hero-row{flex-direction:column;align-items:stretch;gap:22px;}
  .ph-headline{font-size:clamp(30px,9.5vw,40px);letter-spacing:-.5px;line-height:1.08;}
  .ph-headline-sm{font-size:19px;}
  .ph-headline-sub{max-width:60ch;margin-top:10px;font-size:13.5px;line-height:1.66;}
  .ph-cta-row{margin-top:22px;}
  .ph-cta{font-size:13.5px;padding:6px 6px 6px 18px;}
  .ph-cta .dot{width:28px;height:28px;font-size:13px;}

  /* The breakage readout — full-width terminal card */
  .ph-break-panel{min-width:0;width:100%;font-size:11px;line-height:1.75;padding:14px 15px;}

  /* Bridge — tighter edges, same edge-anchored drama */
  .ph-bridge-cols{padding:0 18px;}
  .ph-bridge span{font-size:clamp(26px,8.6vw,38px);}

  /* DETECT / HEAL — stacked cards with colored identity rails */
  .ph-feat{width:auto;padding:16px 16px 18px;background:rgba(255,255,255,0.03);
    border:1px solid rgba(255,255,255,0.09);border-left:3px solid var(--ph-red);border-radius:12px;}
  .ph-feat.is-heal{border-left-color:var(--ph-green);}
  .ph-feat .ph-eyebrow-grey{margin-bottom:10px;}
  .ph-feat .ph-headline-sub{margin-top:8px;font-size:13px;color:rgba(255,255,255,0.68);}

  /* HOW IT WORKS — vertical chapter; word on top, steps below, all readable */
  .ph-how{inset:14px;}
  .ph-how-inner{flex-direction:column;align-items:flex-start;justify-content:flex-start;
    gap:20px;padding:26px 22px 30px;overflow-y:auto;-webkit-overflow-scrolling:touch;}
  .ph-how-word{font-size:clamp(44px,15vw,64px);line-height:.95;}
  .ph-how-right{width:100%;flex:1 1 auto;padding:0;gap:12px;}
  .ph-how-step h3{font-size:14.5px;}
  .ph-how-step p{font-size:12.5px;line-height:1.6;max-width:none;}
  .ph-how-next-text{font-size:17vw;}
  .ph-how-next-sub{font-size:10px;letter-spacing:.24em;}

  /* FINAL FRAME — thumb-sized search, no iOS input zoom */
  .ph-final-bar{bottom:max(24px,env(safe-area-inset-bottom));gap:12px;width:min(560px,92vw);}
  .ph-final-title{font-size:min(21vw,84px);letter-spacing:.08em;margin-bottom:4px;}
  .ph-search{padding:9px 9px 9px 12px;border-radius:26px;}
  .ph-search .ph-search-icon{width:32px;height:32px;font-size:14px;}
  .ph-search input{font-size:16px;} /* ≥16px prevents iOS focus zoom-in */
  .ph-search-go{font-size:13px;padding:9px 16px;}
  .ph-trust-ticker{font-size:9.5px;letter-spacing:1.4px;padding:7px 14px;text-align:center;}
  .ph-search-hint{font-size:10px;margin-top:2px;}
  .ph-search-chips{gap:8px;}
  .ph-search-chip{font-size:11.5px;padding:7px 13px;}
}
@media (max-width:380px){
  .ph-headline{font-size:27px;}
  .ph-bridge span{font-size:23px;}
  .ph-how-word{font-size:40px;}
}
`

export default function HeroOverlay() {
  const router = useRouter()
  const revealedRef = useRef(false)
  const [revealed, setRevealed] = useState(false)
  const bridgeRevealedRef = useRef(false)
  const [bridgeRevealed, setBridgeRevealed] = useState(false)
  const secondRevealedRef = useRef(false)
  const [secondRevealed, setSecondRevealed] = useState(false)
  const howPhaseRef = useRef<'hidden' | 'show' | 'exit' | 'next' | 'dismiss'>('hidden')
  const [howPhase, setHowPhase] = useState<'hidden' | 'show' | 'exit' | 'next' | 'dismiss'>('hidden')
  const howStepRef = useRef(-1)
  const [howStep, setHowStep] = useState(-1)
  const [wallOpacity, setWallOpacity] = useState(0)
  const [textOpacity, setTextOpacity] = useState(0)
  // Title fade runs every scroll frame — written straight to the DOM node
  // instead of per-frame React state updates.
  const titleRef = useRef<HTMLDivElement>(null)
  let lastTitleOpacity = -1
  const applyTitle = (value: number) => {
    if (Math.abs(value - lastTitleOpacity) <= 0.005) return
    lastTitleOpacity = value
    const el = titleRef.current
    if (!el) return
    el.style.opacity = String(value)
    const mask = `linear-gradient(to bottom, #000 0%, #000 ${Math.max(0, value * 100 - 14)}%, transparent ${value * 100 + 14}%)`
    el.style.webkitMaskImage = mask
    el.style.maskImage = mask
  }
  const [isPortraitMobile, setIsPortraitMobile] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  // Live trust line from the real production database — rendered only when
  // there is something true to say (no fabricated zeros-bragging).
  const [trustLine, setTrustLine] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch('/api/healing?limit=1')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { stats?: { verifiedObservations?: number; recovered?: number; totalHeals?: number } } | null) => {
        if (cancelled || !d?.stats) return
        const { verifiedObservations, recovered, totalHeals } = d.stats
        if ((verifiedObservations ?? 0) > 0) {
          const parts = [`✓ ${verifiedObservations} VERIFIED PRICES PUBLISHED`]
          if ((totalHeals ?? 0) > 0) parts.push(`${recovered}/${totalHeals} BREAKS RECOVERED`)
          setTrustLine(parts.join(' · '))
        }
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  const goToMonitor = (q?: string) => {
    const query = (q ?? searchQuery).trim()
    if (!query) return
    router.push(`/monitor?q=${encodeURIComponent(query)}`)
  }

  // Scroll reveal + portrait detection
  useEffect(() => {
    let raf = 0

    const checkScreen = () => {
      const isPortrait = window.innerHeight > window.innerWidth
      setIsPortraitMobile(isPortrait)
    }

    // Scroll range only changes on resize (fixed-height track) — cache it so
    // the scroll handler never touches layout.
    let maxScroll = document.documentElement.scrollHeight - window.innerHeight

    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0

        // Title: fade in after ~2-3 scrolls, fade out before first section and back at top
        let titleOpacityValue = 0
        if (progress > TITLE_FADE_IN_START && progress < TITLE_FADE_OUT_END) {
          if (progress < TITLE_FADE_IN_END) {
            titleOpacityValue = (progress - TITLE_FADE_IN_START) / (TITLE_FADE_IN_END - TITLE_FADE_IN_START)
          } else if (progress < TITLE_FADE_OUT_START) {
            titleOpacityValue = 1
          } else {
            titleOpacityValue = 1 - (progress - TITLE_FADE_OUT_START) / (TITLE_FADE_OUT_END - TITLE_FADE_OUT_START)
          }
        }
        titleOpacityValue = Math.max(0, Math.min(1, titleOpacityValue))
        applyTitle(titleOpacityValue)

        // First content: visible between REVEAL_AT and HIDE_AT
        const shouldShow = progress >= REVEAL_AT && progress < HIDE_AT

        if (shouldShow && !revealedRef.current) {
          revealedRef.current = true
          setRevealed(true)
        } else if (!shouldShow && revealedRef.current) {
          revealedRef.current = false
          setRevealed(false)
        }

        // Bridge line: fills the gap between problem and solution chapters
        const shouldShowBridge = progress >= HIDE_AT && progress < SECOND_REVEAL_AT
        if (shouldShowBridge && !bridgeRevealedRef.current) {
          bridgeRevealedRef.current = true
          setBridgeRevealed(true)
        } else if (!shouldShowBridge && bridgeRevealedRef.current) {
          bridgeRevealedRef.current = false
          setBridgeRevealed(false)
        }

        // Second content: shows at SECOND_REVEAL_AT, stays while scrolling down, fades on scroll back up
        const shouldShowSecond = progress >= SECOND_REVEAL_AT && progress < SECOND_HIDE_AT

        if (shouldShowSecond && !secondRevealedRef.current) {
          secondRevealedRef.current = true
          setSecondRevealed(true)
        } else if (!shouldShowSecond && secondRevealedRef.current) {
          secondRevealedRef.current = false
          setSecondRevealed(false)
        }

        // HOW IT WORKS box: rises up once the About section has been read,
        // then heading flies left / steps fly right to reveal the next content,
        // then the whole box slides up and away to reveal the final frame
        let phase: 'hidden' | 'show' | 'exit' | 'next' | 'dismiss' = 'hidden'
        if (progress >= BOX_REVEAL_AT) {
          if (progress < BOX_EXIT_AT) phase = 'show'
          else if (progress < BOX_NEXT_AT) phase = 'exit'
          else if (progress < BOX_DISMISS_AT) phase = 'next'
          else phase = 'dismiss'
        }
        if (phase !== howPhaseRef.current) {
          howPhaseRef.current = phase
          setHowPhase(phase)
        }

        // Progressive step reveal inside the HOW chapter: each scroll slice
        // activates the next step, so fast scrolling still walks through 01→05.
        let stepIdx = -1
        if (phase === 'show') {
          const sub = (progress - BOX_REVEAL_AT) / (BOX_EXIT_AT - BOX_REVEAL_AT)
          stepIdx = Math.max(0, Math.min(HOW_STEPS.length - 1, Math.floor(sub * (HOW_STEPS.length + 1))))
        } else if (phase === 'exit' || phase === 'next' || phase === 'dismiss') {
          stepIdx = HOW_STEPS.length
        }
        if (stepIdx !== howStepRef.current) {
          howStepRef.current = stepIdx
          setHowStep(stepIdx)
        }

        // Wall + text fade tied to scroll position (0.86 -> 0.92 -> 0.97),
        // so there is never a black gap no matter how fast the user scrolls
        const wallT = Math.max(0, Math.min(1, (progress - BOX_EXIT_AT) / (BOX_NEXT_AT - BOX_EXIT_AT)))
        const nextOpacity = phase === 'next' || phase === 'dismiss' ? 1 : wallT
        setWallOpacity((prev) => (Math.abs(prev - nextOpacity) > 0.005 ? nextOpacity : prev))
        const txt = phase === 'next' || phase === 'dismiss' ? 1 : 0
        setTextOpacity((prev) => (Math.abs(prev - txt) > 0.005 ? txt : prev))
      })
    }

    const onResize = () => {
      checkScreen()
      maxScroll = document.documentElement.scrollHeight - window.innerHeight
      onScroll()
    }

    checkScreen()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    onScroll()

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      cancelAnimationFrame(raf)
    }
  }, [])

  const revealCls = () => (revealed ? 'ph-reveal show' : 'ph-reveal')
  const bridgeRevealCls = () => (bridgeRevealed ? 'ph-reveal show' : 'ph-reveal')
  const secondRevealCls = () => (secondRevealed ? 'ph-reveal show' : 'ph-reveal')

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleNavClick = (label: string) => {
    if (label === 'Home') {
      scrollToTop()
    } else if (label === 'How It Works') {
      const max = document.documentElement.scrollHeight - window.innerHeight
      window.scrollTo({ top: max * (BOX_REVEAL_AT + 0.012), behavior: 'smooth' })
    } else if (label === 'Monitors' || label === 'History') {
      // Client-side navigation keeps the frame cache warm — a full reload
      // would re-fetch 32MB of cinema frames.
      router.push('/monitors')
    } else if (label === 'Observatory') {
      router.push('/observatory')
    } else if (label === 'Resilience Lab') {
      router.push('/lab')
    } else if (label === 'Monitor' || label === 'Start Monitoring') {
      const max = document.documentElement.scrollHeight - window.innerHeight
      window.scrollTo({ top: max, behavior: 'smooth' })
    }
  }

  // Smooth, capped wheel scrolling — fast flicks glide instead of teleporting,
  // so no chapter gets skipped. Keyboard/scrollbar/touch stay native.
  useEffect(() => {
    if (isPortraitMobile) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let target = window.scrollY
    let current = window.scrollY
    let lastSet = window.scrollY
    let raf = 0
    let active = false

    // Cached range (fixed-height track) — refreshed on resize, never read
    // inside the wheel hot path.
    let maxScrollValue = document.documentElement.scrollHeight - window.innerHeight
    const onResizeCache = () => {
      maxScrollValue = document.documentElement.scrollHeight - window.innerHeight
    }
    window.addEventListener('resize', onResizeCache, { passive: true })
    const maxScroll = () => maxScrollValue

    const loop = () => {
      current += (target - current) * 0.16
      if (Math.abs(target - current) < 0.75) {
        current = target
        lastSet = current
        window.scrollTo(0, current)
        active = false
        return
      }
      lastSet = current
      window.scrollTo(0, current)
      raf = requestAnimationFrame(loop)
    }

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.defaultPrevented) return
      e.preventDefault()
      const delta = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaY
      // Cap a single gesture so one flick can never skip whole chapters,
      // but keep the ceiling generous enough that traversal never feels slow.
      const capped = Math.max(-window.innerHeight * 2.2, Math.min(window.innerHeight * 2.2, delta * 0.92))
      target = Math.max(0, Math.min(maxScroll(), target + capped))
      if (!active) {
        active = true
        current = window.scrollY
        raf = requestAnimationFrame(loop)
      }
    }

    const onExternalScroll = () => {
      // Resync when the scroll came from outside this easing loop
      if (!active && Math.abs(window.scrollY - lastSet) > 1.5) {
        target = window.scrollY
        current = window.scrollY
        lastSet = current
      }
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('scroll', onExternalScroll, { passive: true })
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('scroll', onExternalScroll)
      window.removeEventListener('resize', onResizeCache)
      cancelAnimationFrame(raf)
    }
  }, [isPortraitMobile])

  if (isPortraitMobile) {
    // Compact viewports run the SAME cinematic — the overlay below restyles
    // itself through the ≤720px media queries (stacked chapters, touch-sized
    // controls). One code path, every screen.
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 20,
        fontFamily: 'var(--font-inter), "Inter", sans-serif',
        color: '#fff',
        pointerEvents: 'none',
        textRendering: 'optimizeLegibility',
      }}
    >
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      <div className="ph-card">
        <header className="ph-header">
          <div className="ph-logo" onClick={scrollToTop}>
            <span className="mark">::</span>
            <span>PUL<span className="dna">SE</span></span>
          </div>
          <nav className="ph-nav">
            {['Home', 'How It Works', 'Monitors', 'Resilience Lab', 'Observatory'].map((label) => (
              <span
                key={label}
                role="button"
                tabIndex={0}
                onClick={() => handleNavClick(label)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleNavClick(label) } }}
              >
                {label}
              </span>
            ))}
          </nav>
          <div className="ph-contact" onClick={() => handleNavClick('Start Monitoring')}>
            Start Monitoring
            <span className="dot">↗</span>
          </div>
        </header>

        <main className="ph-main">
          <div className="ph-bg">
            <span style={{ left: '6%', top: '62%', fontSize: 16, animationDuration: '6.5s', animationDelay: '0.3s' }}>✕</span>
            <span style={{ left: '14%', top: '20%', fontSize: 11, animationDuration: '8s', animationDelay: '1.4s' }}>✕</span>
            <span style={{ left: '2%', top: '85%', fontSize: 13, animationDuration: '7.2s', animationDelay: '0.8s' }}>○</span>
            <span style={{ left: '80%', top: '70%', fontSize: 15, animationDuration: '7.6s', animationDelay: '0.5s' }}>✕</span>
            <span style={{ left: '88%', top: '30%', fontSize: 12, animationDuration: '9s', animationDelay: '1.8s' }}>✕</span>
            <span style={{ left: '73%', top: '90%', fontSize: 12, animationDuration: '6.8s', animationDelay: '1.1s' }}>○</span>
            <span className="ring" style={{ left: '19%', top: '52%', width: 10, height: 10, animation: 'ph-drift-slow 8s ease-in-out infinite', animationDelay: '0.6s' }} />
            <span className="ring" style={{ left: '83%', top: '52%', width: 12, height: 12, animation: 'ph-drift-slow 7.4s ease-in-out infinite', animationDelay: '1.3s' }} />
          </div>

          {/* PULSE Title - foggy top-to-bottom reveal on scroll */}
          <div className="ph-title" ref={titleRef}>
            PULSE
          </div>

          <div className="ph-section-upper">
            <div className={revealCls()} style={{ transitionDelay: '0ms' }}>
              <div className="ph-eyebrow">| &nbsp;THE PROBLEM&nbsp; |</div>
            </div>

            <div className={revealCls()} style={{ transitionDelay: '120ms' }}>
              <div className="ph-hero-row" style={{ alignItems: 'flex-start' }}>
                <div>
                  <div className="ph-headline">THE WEB<br />CHANGES<br />EVERY DAY.</div>
                  <div className="ph-headline-sub">
                    Pages change. Selectors move. Data disappears.
                  </div>
                  <div className="ph-cta-row">
                    <button className="ph-cta" onClick={() => handleNavClick('Monitor')}>
                      Monitor
                      <span className="dot">↗</span>
                    </button>
                  </div>
                </div>

                <div className="ph-break-panel">
                  <div className="bp-title"><span className="bp-dot" />WHAT BREAKAGE LOOKS LIKE</div>
                  <div className="bp-row"><span>product_name</span><span>&ldquo;xxxx xxxx xxxx&rdquo;</span></div>
                  <div className="bp-row"><span>price</span><span className="bp-bad">— NOT FOUND</span></div>
                  <div className="bp-row"><span>selector</span><span className="bp-bad">.a-price-whole × GONE</span></div>
                  <div className="bp-row"><span>status</span><span className="bp-bad">UNUSABLE DATA</span></div>
                </div>
              </div>
            </div>
          </div>

          {/* Bridge — the pivot line between problem and solution */}
          <div className="ph-bridge">
            <div className={bridgeRevealCls()}>
              <div className="ph-bridge-cols">
                <div className="ph-bridge-col">
                  <span>THIS</span>
                  <span>IS</span>
                  <span>WHERE</span>
                </div>
                <div className="ph-bridge-col right">
                  <span className="accent">PULSE</span>
                  <span>COMES</span>
                  <span>IN.</span>
                </div>
              </div>
            </div>
          </div>

          {/* Second content section - SELF-HEALING / ALWAYS ON */}
          <div className="ph-section">
            <div className={secondRevealCls()} style={{ transitionDelay: '0ms' }}>
              <div className="ph-hero-row" style={{ alignItems: 'flex-start', justifyContent: 'space-between', gap: 'clamp(40px,5vw,80px)' }}>
                {/* Left side: DETECT */}
                <div className="ph-feat">
                  <div className="ph-eyebrow-grey">| &nbsp;PULSE DETECTS&nbsp; |</div>
                  <div className="ph-headline-sm">
                    Set It. Forget It. Get Notified.
                  </div>
                  <div className="ph-headline-sub">
                    Pick any product and PULSE watches it around the clock — every price run through strict validation before you ever see it. No refreshing tabs, no stale numbers, no silent failures.
                  </div>
                </div>

                {/* Right side: HEAL */}
                <div className="ph-feat is-heal">
                  <div className="ph-eyebrow-grey">| &nbsp;BRIGHT DATA HEALS&nbsp; |</div>
                  <div className="ph-headline-sm">
                    When a Scraper Dies, PULSE Rebuilds It
                  </div>
                  <div className="ph-headline-sub">
                     The moment extraction breaks, PULSE triggers Bright Data&apos;s healing workflow — the collector repairs itself, re-runs the page, and re-validates the data on its own. You just watch the recovery happen live.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>

        <footer className="ph-footer">
          {howPhase !== 'dismiss' && <div className="ph-scroll">↓ Scroll to explore</div>}
          <div style={{ width: 90 }} />
        </footer>
      </div>

      {/* Final frame — appears instantly the moment the box starts sliding up */}
      {howPhase === 'dismiss' && (
        <div className="ph-final" aria-hidden={false}>
          <img src="/last.webp" alt="" draggable={false} />
          <div className="ph-final-bar">
            <div className="ph-final-title">PULSE</div>
            <form className="ph-search" onSubmit={(e) => { e.preventDefault(); goToMonitor() }}>
              <span className="ph-search-icon">⌕</span>
              <input
                ref={searchRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any product…"
                aria-label="Search product to monitor"
                autoFocus
              />
              <button type="submit" className="ph-search-go">
                Monitor ↗
              </button>
            </form>
            {trustLine && (
              <div className="ph-trust-ticker" suppressHydrationWarning>{trustLine}</div>
            )}
            <div className="ph-search-hint">Try one of these</div>
            <div className="ph-search-chips">
              {SUGGESTED_SEARCHES.map((s) => (
                <button key={s} type="button" className="ph-search-chip" onClick={() => { setSearchQuery(s); goToMonitor(s) }}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* HOW IT WORKS — closing chapter */}
      <div className={`ph-how${howPhase === 'hidden' ? '' : ` ${howPhase}`}`} aria-hidden={howPhase === 'hidden'}>
        <div className="ph-how-inner">
          <div className="ph-how-left">
            <h2 className="ph-how-word">
              How
              <br />
              It
              <br />
              <span className="red">Works</span>
            </h2>
          </div>
          <div className="ph-how-right">
            {HOW_STEPS.map((step, i) => (
              <div className={`ph-how-step${i < howStep ? ' seen' : ''}${i === howStep ? ' cur' : ''}`} key={step.title}>
                <span className="num">0{i + 1}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="ph-how-next" style={{ opacity: wallOpacity }}>
          <div className="ph-how-next-wall" aria-hidden="true">
            <DriftWall
              items={WALL_ITEMS}
              columns={5}
              tileWidth={200}
              tileHeight={132}
              gap={18}
              tilt={16}
              turn={-14}
              perspective={1200}
              depth={120}
              speed={42}
              direction="up"
              variance={0.45}
              parallax={0.6}
              lift={64}
              fade={0.6}
              dim={0.72}
              overlayColor="#000000"
              radius={14}
              roll={0}
              pauseOnHover={false}
              grayscale={false}
            />
          </div>
          <div className="ph-how-next-stack" style={{ opacity: textOpacity, transform: `translateY(${(1 - textOpacity) * 18}px)` }}>
            <span className="ph-how-next-text">DATA YOU CAN TRUST.</span>
            <span className="ph-how-next-sub">Even when the web changes.</span>
          </div>
        </div>
      </div>
    </div>
  )
}