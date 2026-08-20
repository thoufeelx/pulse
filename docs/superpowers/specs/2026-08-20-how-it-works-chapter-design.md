# PULSE Landing — "HOW IT WORKS" Closing Chapter Design

**Date:** 2026-08-20
**Status:** Approved

## Problem

The landing scroll experience ends abruptly after the About/self-healing section. There is no visual payoff explaining how the product works — the user asked for a cinematic closing chapter: a black box that rises up when the About section ends, showing "HOW IT WORKS" big and bold on the left and elaborated steps on the right. No CTA button inside.

## Design

### Trigger & timing
- New phase in `hero-overlay.tsx` (the fixed overlay). Appears at scroll progress **≥ 0.88** (about section ends), stays until user scrolls back above it (slides down away).
- `BOX_REVEAL_AT = 0.88` constant alongside existing `REVEAL_AT`/`HIDE_AT` constants.

### The box
- `position: fixed`, inset `0.4in` on all sides, opaque black `#000`.
- Hairline border `rgba(255,255,255,0.08)`, corner radius `clamp(12px, 2vw, 24px)`.
- Sits at `z-index: 14` — above the scroll content, below header nav/footer (which stay clickable).
- Enter: `translateY(100%) → 0` over ~900ms with `cubic-bezier(.22,1,.36,1)`. Exit: reverse. Uses transform/opacity only.

### Layout (two columns)
- **Left:** `HOW / IT / WORKS` stacked — Poppins 700, `clamp(56px, 9vw, 170px)`, white, `WORKS` in red `#ff3b3b`, tight line-height, uppercase.
- **Right:** 5 steps, each = red mono number (`01`–`05`), Poppins semibold title, Inter muted description (elaborated copy, see table). Staggered fade+slide-in at 50ms intervals once the box settles.
- Responsive (< 720px): single column, heading on top, steps below.
- Optional top-left eyebrow `| HOW IT WORKS |` in muted mono to match the About section's eyebrow language.

### Step copy (elaborated)

| # | Title | Description |
|---|-------|-------------|
| 01 | Search | Search any product in plain words — PULSE fans out across Amazon, Flipkart, Croma & more, live prices from every retailer in one glance. |
| 02 | Compare | Every listing side by side — price, retailer, rating. Pick the exact variant, country and source that matters to you. |
| 03 | Monitor | Click Monitor. PULSE locks onto the exact listing, reads its details, and captures the first price instantly. |
| 04 | Track | PULSE checks the price every single day — automatically. No refreshing, no manual checking, no missed dips. |
| 05 | Alert | Set a target price. The moment it hits, PULSE pings you — email or webhook, wherever you are. |

### Accessibility & motion
- Respects `prefers-reduced-motion` (box appears instantly, no rise/stagger).
- No emoji icons; no color-only meaning (numbers carry the structure).
- 8px-spacing rhythm, muted secondary text kept ≥ 3:1 contrast on black.

## Out of scope
- No CTA button inside the box (per request).
- No new files — only `src/components/pulse/hero-overlay.tsx` changes.
- Loader, canvas scroll-animation, other pages untouched.

## Acceptance criteria
1. Scrolling past the About section (~88%) slides the black inset box up with HOW/IT/WORKS + 5 staggered steps.
2. Scrolling back up dismisses the box (slides down), About section returns.
3. Header nav and footer remain usable; no console errors; `npx tsc --noEmit` clean.
4. Reduced-motion users see content without animation.
5. Works on desktop + narrow landscape layouts.