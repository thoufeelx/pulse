'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import DriftWall from '@/components/pulse/drift-wall'

const REVEAL_AT = 0.42
const HIDE_AT = 0.54
const SECOND_REVEAL_AT = 0.60
const SECOND_HIDE_AT = 0.82
const TITLE_FADE_IN_START = 0.02
const TITLE_FADE_IN_END = 0.32
const TITLE_FADE_OUT_START = 0.36
const TITLE_FADE_OUT_END = 0.42
const BOX_REVEAL_AT = 0.82
const BOX_EXIT_AT = 0.90
const BOX_NEXT_AT = 0.945
const BOX_DISMISS_AT = 0.975

const SUGGESTED_SEARCHES = [
  'Samsung Galaxy S25 Ultra',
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
.ph-nav span.active{color:var(--ph-red);}
.ph-nav span.active::after{transform:scaleX(1);transform-origin:left;}
.ph-main{position:relative;z-index:5;display:flex;flex-direction:column;flex:1;}
.ph-bg{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;}
.ph-bg span{position:absolute;color:var(--ph-red);font-family:var(--font-poppins),'Poppins',sans-serif;opacity:.18;display:block;animation:ph-drift 7s ease-in-out infinite;}
.ph-bg .ring{border:1.5px solid var(--ph-red);border-radius:50%;opacity:.16;}
@keyframes ph-drift{0%,100%{transform:translateY(0) rotate(0);opacity:.12;}50%{transform:translateY(-18px) rotate(12deg);opacity:.32;}}
@keyframes ph-drift-slow{0%,100%{transform:translateY(0) scale(1);opacity:.10;}50%{transform:translateY(14px) scale(1.08);opacity:.26;}}
.ph-eyebrow{font-size:clamp(10.5px,0.8vw,14px);letter-spacing:clamp(2.5px,0.2vw,4px);color:var(--ph-muted);border-top:1px solid var(--ph-hair);border-bottom:1px solid var(--ph-hair);display:inline-block;padding:clamp(5px,0.4vw,8px) 0;margin-bottom:clamp(30px,2.5vw,44px);}
.ph-eyebrow-red{font-size:clamp(10.5px,0.8vw,14px);letter-spacing:clamp(2.5px,0.2vw,4px);color:var(--ph-red);border-top:1px solid var(--ph-red);border-bottom:1px solid var(--ph-red);display:inline-block;padding:clamp(5px,0.4vw,8px) 0;margin-bottom:clamp(24px,2vw,32px);}
.ph-eyebrow-green{font-size:clamp(10.5px,0.8vw,14px);letter-spacing:clamp(2.5px,0.2vw,4px);color:var(--ph-green);border-top:1px solid rgba(46,229,107,0.55);border-bottom:1px solid rgba(46,229,107,0.55);display:inline-block;padding:clamp(5px,0.4vw,8px) 0;margin-bottom:clamp(24px,2vw,32px);}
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
  display:flex;justify-content:center;align-items:flex-start;
  gap:clamp(48px,9vw,160px);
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
.ph-headline-sub{font-family:var(--font-inter),'Inter',sans-serif;font-size:clamp(13px,1vw,17px);line-height:1.7;color:var(--ph-muted);font-weight:400;max-width:clamp(220px,22vw,400px);margin-top:clamp(16px,1.5vw,24px);letter-spacing:0;text-align:justify;}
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
@media (max-width:720px){
  .ph-card{padding:24px 20px;}
  .ph-nav{display:none;}
  .ph-headline{font-size: clamp(32px, 8vw, 44px);}
  .ph-hero-row{gap:14px;}
}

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
  .ph-how-inner{flex-direction:column; align-items:flex-start; justify-content:flex-start; gap:32px; overflow-y:auto;}
  .ph-how-word{font-size:clamp(48px,13vw,72px);}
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

/* Final-frame spider — hangs beside the search bar, leans toward the cursor */
.ph-spider-par{
  position:absolute;
  top:0;right:clamp(3%,6vw,9%);
  width:250px;height:54vh;
  transform:translate(var(--par-x,0px),var(--par-y,0px));
  transition:transform .25s ease-out;
  z-index:1;
  pointer-events:none;
}
.ph-spider-rig{
  position:relative;
  width:100%;height:100%;
  animation:ph-spider-descend 2.4s cubic-bezier(.22,1,.36,1) both;
}
@keyframes ph-spider-descend{
  from{transform:translateY(-110%);}
  to{transform:translateY(0);}
}
.ph-spider-thread{
  position:absolute;
  left:50%;top:0;
  width:1px;height:calc(100% - 96px);
  background:linear-gradient(to bottom,rgba(255,255,255,0) 0%,rgba(255,255,255,.34) 12%,rgba(255,255,255,.28) 82%,rgba(255,26,26,.5) 100%);
}
.ph-spider{
  position:absolute;
  left:50%;bottom:0;
  width:236px;height:auto;
  margin-left:-118px;
  transform-origin:50% 8%;
  filter:drop-shadow(0 14px 34px rgba(255,26,26,.22)) drop-shadow(0 0 2px rgba(255,255,255,.08));
  animation:ph-spider-bob 5.6s ease-in-out infinite alternate;
}
@keyframes ph-spider-bob{
  from{transform:rotate(-1.6deg) translateY(0);}
  to{transform:rotate(1.6deg) translateY(12px);}
}
.ph-spider .leg{
  fill:none;
  stroke:#16161a;
  stroke-width:6.5;
  stroke-linecap:round;
}
.ph-spider .leg.l1,.ph-spider .leg.r1{transform-origin:var(--lo,110px 60px);animation:ph-leg-front 3.8s ease-in-out infinite alternate;}
.ph-spider .leg.l1{--lo:96px 60px;}
.ph-spider .leg.r1{--lo:124px 60px;}
@keyframes ph-leg-front{
  from{transform:rotate(-3.5deg);}
  to{transform:rotate(3.5deg);}
}

/* Search bar heartbeat — the PULSE in the product */
.ph-final .ph-search{animation:ph-search-beat 3.2s ease-in-out infinite;}
@keyframes ph-search-beat{
  0%,100%{box-shadow:0 0 0 rgba(255,59,59,0), inset 0 0 0 rgba(255,59,59,0);}
  42%{box-shadow:0 0 26px rgba(255,59,59,0.16), inset 0 0 0 rgba(255,59,59,0);}
  50%{box-shadow:0 0 38px rgba(255,59,59,0.24), inset 0 0 18px rgba(255,59,59,0.05);}
  58%{box-shadow:0 0 26px rgba(255,59,59,0.16), inset 0 0 0 rgba(255,59,59,0);}
}
@media (max-width:900px){
  .ph-spider-par{display:none;}
}
@media (prefers-reduced-motion: reduce){
  .ph-spider-rig{animation:none;}
  .ph-spider{animation:none;}
  .ph-spider .leg.l1,.ph-spider .leg.r1{animation:none;}
  .ph-final .ph-search{animation:none;}
}

/* Portrait lock overlay */
.ph-portrait-lock{
  position:fixed;inset:0;z-index:1000;
  background:#000;color:#fff;
  display:flex;flex-direction:column;align-items:center;justify-content:center;
  font-family:var(--font-inter),'Inter',sans-serif;
  text-align:center;padding:24px;
}
.ph-portrait-lock svg{width:80px;height:80px;margin-bottom:24px;color:var(--ph-red);animation:rotate-hint 2s ease-in-out infinite;}
@keyframes rotate-hint{0%,100%{transform:rotate(-15deg);}50%{transform:rotate(15deg);}}
.ph-portrait-lock h2{font-size:clamp(20px,5vw,28px);margin-bottom:12px;font-weight:600;}
.ph-portrait-lock p{font-size:clamp(14px,3.5vw,18px);color:var(--ph-muted);max-width:280px;line-height:1.5}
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
  const [titleOpacity, setTitleOpacity] = useState(0)
  const [monitorActive, setMonitorActive] = useState(false)
  const [isPortraitMobile, setIsPortraitMobile] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const spiderRef = useRef<HTMLDivElement>(null)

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

    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight
        const progress = max > 0 ? window.scrollY / max : 0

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
        setTitleOpacity((prev) => (Math.abs(prev - titleOpacityValue) > 0.01 ? titleOpacityValue : prev))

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
        const textT = Math.max(0, Math.min(1, (progress - BOX_NEXT_AT + 0.012) / 0.024))
        const nextOpacity = phase === 'next' || phase === 'dismiss' ? 1 : wallT
        setWallOpacity((prev) => (Math.abs(prev - nextOpacity) > 0.005 ? nextOpacity : prev))
        const txt = phase === 'next' || phase === 'dismiss' ? 1 : 0
        setTextOpacity((prev) => (Math.abs(prev - txt) > 0.005 ? txt : prev))
      })
    }

    const onResize = () => {
      checkScreen()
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
    setMonitorActive(false)
  }

  const handleNavClick = (label: string) => {
    if (label === 'Home') {
      scrollToTop()
    } else if (label === 'How It Works') {
      const max = document.documentElement.scrollHeight - window.innerHeight
      window.scrollTo({ top: max * (BOX_REVEAL_AT + 0.012), behavior: 'smooth' })
    } else if (label === 'Monitors' || label === 'History') {
      window.location.href = '/monitors'
    } else if (label === 'Observatory') {
      window.location.href = '/observatory'
    } else if (label === 'Resilience Lab') {
      window.location.href = '/lab'
    } else if (label === 'Monitor' || label === 'Start Monitoring') {
      const max = document.documentElement.scrollHeight - window.innerHeight
      window.scrollTo({ top: max, behavior: 'smooth' })
    }
  }

  // Spider parallax — the final-frame spider leans toward the cursor.
  useEffect(() => {
    if (howPhase !== 'dismiss' || isPortraitMobile) return
    let raf = 0
    const onMove = (e: MouseEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const el = spiderRef.current
        if (!el) return
        const nx = (e.clientX / window.innerWidth - 0.5) * 2
        const ny = (e.clientY / window.innerHeight - 0.5) * 2
        el.style.setProperty('--par-x', `${(nx * 18).toFixed(1)}px`)
        el.style.setProperty('--par-y', `${(ny * 12).toFixed(1)}px`)
      })
    }
    window.addEventListener('mousemove', onMove)
    return () => {
      window.removeEventListener('mousemove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [howPhase, isPortraitMobile])

  if (isPortraitMobile) {
    return (
      <div className="ph-portrait-lock" style={{ pointerEvents: 'auto' }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 18a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5h5"/>
          <path d="M12 4v16"/>
        </svg>
        <h2>Rotate your device</h2>
        <p>This experience is designed for a larger screen. Turn your phone to landscape for better performance.</p>
      </div>
    )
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
            <span onClick={() => handleNavClick('Home')}>Home</span>
            <span onClick={() => handleNavClick('How It Works')}>How It Works</span>
            <span onClick={() => handleNavClick('Monitors')}>Monitors</span>
            <span onClick={() => handleNavClick('Resilience Lab')}>Resilience Lab</span>
            <span onClick={() => handleNavClick('Observatory')}>Observatory</span>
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
          <div
            className="ph-title"
            style={{
              opacity: titleOpacity,
              WebkitMaskImage: `linear-gradient(to bottom, #000 0%, #000 ${Math.max(0, titleOpacity * 100 - 14)}%, transparent ${titleOpacity * 100 + 14}%)`,
              maskImage: `linear-gradient(to bottom, #000 0%, #000 ${Math.max(0, titleOpacity * 100 - 14)}%, transparent ${titleOpacity * 100 + 14}%)`,
            }}
          >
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
                  <div className="bp-title"><span className="bp-dot" />LIVE EXTRACTION</div>
                  <div className="bp-row"><span>product_name</span><span>"xxxx xxxx xxxx"</span></div>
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
                  <span className="dim">PULSE</span>
                  <span className="dim">COMES</span>
                  <span className="accent">IN.</span>
                </div>
              </div>
            </div>
          </div>

          {/* Second content section - SELF-HEALING / ALWAYS ON */}
          <div className="ph-section">
            <div className={secondRevealCls()} style={{ transitionDelay: '0ms' }}>
              <div className="ph-hero-row" style={{ alignItems: 'flex-start', justifyContent: 'space-between', gap: 'clamp(40px,5vw,80px)' }}>
                {/* Left side: DETECT */}
                <div style={{ width: 'clamp(220px,22vw,400px)' }}>
                  <div className="ph-eyebrow-green">| &nbsp;PULSE DETECTS&nbsp; |</div>
                  <div className="ph-headline-sm">
                    Set It. Forget It. Get Notified.
                  </div>
                  <div className="ph-headline-sub">
                    Pick any product and PULSE watches it around the clock — every price run through strict validation before you ever see it. No refreshing tabs, no stale numbers, no silent failures.
                  </div>
                </div>

                {/* Right side: HEAL (green = recovery, not alarm) */}
                <div style={{ width: 'clamp(220px,22vw,400px)' }}>
                  <div className="ph-eyebrow-green">| &nbsp;BRIGHT DATA HEALS&nbsp; |</div>
                  <div className="ph-headline-sm">
                    When a Scraper Dies, PULSE Rebuilds It
                  </div>
                  <div className="ph-headline-sub">
                     The moment extraction breaks, PULSE triggers Bright Data's healing workflow — the collector repairs itself, re-runs the page, and re-validates the data on its own. You just watch the recovery happen live.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>

        <footer className="ph-footer">
          <div className="ph-scroll">↓ Scroll to explore</div>
          <div style={{ width: 90 }} />
        </footer>
      </div>

      {/* Final frame — appears instantly the moment the box starts sliding up */}
      {howPhase === 'dismiss' && (
        <div className="ph-final" aria-hidden={false}>
          <img src="/last.jpeg" alt="" draggable={false} />
          <div className="ph-spider-par" ref={spiderRef} aria-hidden="true">
            <div className="ph-spider-rig">
              <div className="ph-spider-thread" />
              <svg className="ph-spider" viewBox="0 0 220 190">
                <defs>
                  <radialGradient id="sp-body" cx="50%" cy="38%" r="70%">
                    <stop offset="0%" stopColor="#1a1a1c" />
                    <stop offset="55%" stopColor="#0b0b0d" />
                    <stop offset="100%" stopColor="#000" />
                  </radialGradient>
                  <filter id="sp-glow" x="-80%" y="-80%" width="260%" height="260%">
                    <feGaussianBlur stdDeviation="3.2" result="b" />
                    <feMerge>
                      <feMergeNode in="b" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                {/* legs — red-banded, echoing the collector spider in the frames */}
                <g className="sp-legs">
                  <path className="leg l1" d="M96 60 C 66 42, 44 26, 28 36" />
                  <path className="leg l2" d="M93 70 C 58 62, 34 54, 18 64" />
                  <path className="leg l3" d="M94 82 C 60 88, 32 92, 16 106" />
                  <path className="leg l4" d="M99 92 C 72 108, 50 124, 42 146" />
                  <path className="leg r1" d="M124 60 C 154 42, 176 26, 192 36" />
                  <path className="leg r2" d="M127 70 C 162 62, 186 54, 202 64" />
                  <path className="leg r3" d="M126 82 C 160 88, 188 92, 204 106" />
                  <path className="leg r4" d="M121 92 C 148 108, 170 124, 178 146" />
                  <g fill="#ff1a1a" opacity="0.5">
                    <circle cx="52" cy="31" r="1.8" /><circle cx="40" cy="59" r="1.8" />
                    <circle cx="46" cy="91" r="1.8" /><circle cx="57" cy="119" r="1.8" />
                    <circle cx="168" cy="31" r="1.8" /><circle cx="180" cy="59" r="1.8" />
                    <circle cx="174" cy="91" r="1.8" /><circle cx="163" cy="119" r="1.8" />
                  </g>
                </g>
                {/* body */}
                <ellipse cx="110" cy="100" rx="36" ry="45" fill="url(#sp-body)" stroke="rgba(255,255,255,0.07)" strokeWidth="1" />
                <circle cx="110" cy="56" r="19" fill="url(#sp-body)" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
                <ellipse cx="110" cy="104" rx="15" ry="24" fill="#ff1a1a" opacity="0.85" filter="url(#sp-glow)" />
                <ellipse cx="110" cy="112" rx="6" ry="13" fill="#ff5c5c" opacity="0.9" filter="url(#sp-glow)" />
                <g filter="url(#sp-glow)">
                  <circle cx="102" cy="51" r="3.4" fill="#ff1a1a" />
                  <circle cx="118" cy="51" r="3.4" fill="#ff1a1a" />
                  <circle cx="105" cy="58" r="1.7" fill="#ff7d7d" />
                  <circle cx="115" cy="58" r="1.7" fill="#ff7d7d" />
                </g>
              </svg>
            </div>
          </div>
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