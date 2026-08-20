# PULSE Landing — Loading Screen + Butter-Smooth Scroll Rendering

**Date:** 2026-08-20
**Status:** Approved (with note: PULSE text is SMALL, not big)

## Problem

1. `scroll-animation.tsx` paints **black** until a frame decodes; only frames 0–12 are preloaded on start and the preload window is small (`PRELOAD_WINDOW = 12`), so early scroll and the fast segment (frames 108–175) can show black/stale frames.
2. `loading-screen.tsx` is orphaned and broken: it waits for **300** frames while only **258** exist, so it never hides; its red-spider style is not minimalist/professional.

## Design

### 1. Shared frame preloader — `src/lib/frames.ts` (new)

- Module-level cache: `HTMLImageElement[]` (258 entries), all fetched via `/api/frame/<n>?v=6` (same URL as scroll-animation).
- `preloadAllFrames({ onProgress }): Promise<void>` — concurrency-limited (8 parallel), decodes via `img.decode()`, reports progress `0..1`.
- `getFrame(index): HTMLImageElement | null`.
- `isReady()` helper.

### 2. Loading screen — rewrite `src/components/pulse/loading-screen.tsx`

- Full black background (`#000`), fixed, `z-index: 60` (above hero overlay's 20).
- **"PULSE" in all caps, SMALL** (e.g. `font-size: 14–18px`, Poppins 600, `letter-spacing: 6px`), centered.
- Blinking color loop: **white → red (`#ff3b3b`) → white**, gentle ease-in-out ~1.4s cycle (`@keyframes` with color stops), never fully transparent.
- Calls `preloadAllFrames` on mount; on 100% → hold 400ms → fade out (opacity 800ms) → unmount.
- **Safety cap:** 15s max, force fade out regardless.
- Reuses the shared cache — the canvas behind is fully warm when the loader fades.

### 3. Scroll animation — fix `src/components/pulse/scroll-animation.tsx`

- Use `getFrame()` from the shared cache instead of its own `Image` instances (no double downloads).
- Keep frame selection + rAF loop as-is (already smooth once frames are warm).
- **Bug fixes:**
  - Remove the duplicate `resize` listener registration (currently added twice — line 59 and line 131).
  - Reset the canvas transform before `ctx.scale(dpr, dpr)` on resize (currently scales accumulate → blurry/drift after multiple resizes).
- Preload remaining idle frames in background via `requestIdleCallback` fallback loop (defense in depth for the fast segment).

### 4. Mount order — `src/app/page.tsx`

```tsx
<>
  <ScrollAnimation />
  <HeroOverlay />
  <LoadingScreen />
</>
```

Loader sits on top (z-60), fully opaque black, so the canvas warms up hidden behind it; when it fades the animation is instantly smooth.

## Out of scope

- Frame count / animation content changes (258 webp frames stay).
- Landing hero copy or layout changes.
- Other pages / monitoring UI.

## Acceptance criteria

1. On load: black screen with small blinking PULSE (white↔red), no other elements.
2. Loader fades out ≤15s after start; never stays forever.
3. Immediately after fade: frame 0 renders (no black canvas flash).
4. Scrolling the full track never shows black/stale frames — all 258 decoded.
5. `npm run build` passes; dev server renders `/` without console errors.