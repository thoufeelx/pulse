# PULSE — Self-Healing Price Monitoring Platform
**Built for Bright Data Scrape-Verse Hackathon (Aug 17-23, 2026)**

---

## ⚡ What PULSE Does (Latest: Google-Powered Discovery)

Type any product → PULSE searches **Google live** (Web Unlocker, ~1 credit) and returns instant result cards with **image, name, live price, retailer badge** (Amazon, Flipkart, Croma, Samsung.com & more) and a **Monitor** button. Click Monitor → a "Starting monitoring" panel walks through linking the product page, scraping full details (image, description, buy link) from the retailer's site, capturing the first price, and scheduling **automatic daily checks** — all without leaving the page.

```
┌─────────────────────────────────────────────────────────────────┐
│  USER SEARCHES (Google live, 1 credit)                          │
│    ├─ Offers grid + carousel results parsed from HTML           │
│    ├─ Card: image / name / ₹price / retailer badge / rating     │
│    └─ [Monitor] button on every card                            │
├─────────────────────────────────────────────────────────────────┤
│  MONITOR CLICKED (instant, no waiting)                          │
│    ├─ "Starting monitoring" — 5-step progress panel             │
│    ├─ Direct product link resolved (even from carousel items)   │
│    ├─ Detail scrape: JSON-LD image, description, live price     │
│    ├─ First observation seeded VERIFIED from the card price     │
│    └─ Daily monitoring scheduled (1440 min default)             │
├─────────────────────────────────────────────────────────────────┤
│  SYSTEM TAKES OVER                                              │
│    ├─ AMAZON/FLIPKART → shared AI scrapers (1 per retailer)     │
│    ├─ WEB (Croma/Samsung/etc) → unlocker JSON-LD detail scrape  │
│    ├─ Scheduler runs automatically every frequency              │
│    ├─ Validates every observation (price sanity, availability)  │
│    ├─ If validation FAILS → Triggers self-healing               │
│    │   └─ Bright Data AI analyzes what broke → generates fix    │
│    │   └─ Fix auto-approved → scraper updated in-place          │
│    └─ If price crosses threshold → Email + Webhook alert        │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🏗️ Architecture

```
┌─────────────┐     ┌─────────────┐     ┌──────────────────┐
│   Next.js   │────▶│  Supabase   │────▶│  Bright Data     │
│  (Frontend) │     │  (Postgres) │     │  Scraper Studio  │
└─────────────┘     └─────────────┘     └──────────────────┘
       │                   │                      │
       ▼                   ▼                      ▼
  ┌─────────┐       ┌─────────────┐       ┌─────────────┐
  │ React   │       │ 10 Tables:  │       │ bdata CLI:  │
  │ + TS    │       │ • monitors  │       │ create      │
  │ + Tailwind     │ • sources   │       │ run         │
  └─────────┘       │ • collectors│       │ heal        │
                    │ • observations     │ approve     │
                    │ • healing_events  └─────────────┘
                    │ • alerts
                    │ • notification_events
                    └─────────────┘
                           │
                           ▼
                    ┌─────────────┐
                    │   Resend    │
                    │  (Email)    │
                    └─────────────┘
```

---

## 📦 Complete Feature List

### 1. **Google Live Search + One-Click Monitor** (`/` home)
- Live Google search via Web Unlocker (`bdata scrape --format html --country in &gl=in&hl=en`)
- Parses **offers grid** (direct retailer links, merchant, price, MRP) + **carousel** (name, price, rating, reviews, images)
- Result cards: product image (or favicon), name, ₹price, retailer badge, rating/reviews, **Monitor** button
- Card without a direct link → product URL resolved via follow-up Google search (1 credit)
- Monitor click → instant 201, then UI polls `GET /api/monitors/[id]`:
  5-step "Starting monitoring" panel (found on X → linking page → scraping details → first price → daily schedule)
- Detail enrichment: JSON-LD `Product` scrape (image, description, brand, live price) — falls back to AI scraper
- Credit-conserving: search 1, detail 1, monitoring 1 run/source/day
- Retailer classification (`classifyRetailer`): 13 known Indian retailers → AMAZON / FLIPKART / WEB types

### 2. **Monitors Dashboard** (`/monitors`)
- Clean card grid showing all monitors
- Each card displays: product, variant, current price, health score, sources, last check, stock status
- One-click view details, run now, delete
- Empty state with CTA

### 3. **Monitor Detail** (`/monitor/[id]`)
- **Header**: Product image, name, variant, country, live status badge, health bar
- **Buy link**: "Buy on {retailer}" button → the live product page
- **Price Overview**: Current / Lowest / Change with range selector (7d/30d/90d/all)
- **Price Chart**: SVG line chart with price history
- **Calendar Heatmap**: Daily price visualization
- **Sources Panel**: Per-source health cards with last observation, validation status, run button
- **Alert Form**: Create price drop / increase / stock alerts with email + webhook
- **Specs Accordion**: Collapsible product specifications

### 4. **Auto-Scheduler** (`scripts/scheduler.ts`)
- Runs every minute via `node-cron`
- Queries Supabase for monitors where `next_run_at <= now`
- Calls internal API `/api/internal/run-source` for each due source
- Updates `next_run_at` based on monitor frequency
- **Run in production**: `npx tsx scripts/scheduler.ts` (or PM2/Docker)

### 5. **Smart Alerts** (`src/lib/notifications/alerts.ts`)
| Alert Type | Trigger | Email Template | Webhook Payload |
|------------|---------|----------------|-----------------|
| `PRICE_DROP` | Price ≤ target | Green "Price Dropped" | Full JSON |
| `PRICE_INCREASE` | Price ≥ target | Red "Price Increased" | Full JSON |
| `BACK_IN_STOCK` | Availability → in_stock | Blue "Back in Stock" | Full JSON |
| `OUT_OF_STOCK` | Availability → out_of_stock | Amber "Out of Stock" | Full JSON |

- **Email**: Beautiful HTML via Resend, product image, price comparison, CTA button
- **Webhook**: POSTs JSON to Slack/Discord/Notion/custom endpoint
- Both fire in parallel; alert marked `TRIGGERED` if either succeeds
- Notification events logged for audit trail

### 6. **Self-Healing Pipeline** (`src/lib/healing/engine.ts`)
```
Validation FAILS
       │
       ▼
Create healing_event (status: initiated)
       │
       ▼
bdata scraper heal <collector_id> "what broke"
       │
       ▼
AI analyzes → generates fixed scraper code
       │
       ▼
bdata scraper approve <collector_id>
       │
       ▼
Re-run scraper → validate → VERIFIED?
       │
       ├── YES → status: RECOVERED, save observation, reset healing_attempts
       │
       └── NO  → status: FAILED / FAILED_PERMANENTLY (after 3 attempts)
```
- Healing modifies the **same collector_id** — all monitors using it instantly benefit
- Healing history stored in `healing_events` table with trigger reason, AI response, verification result

### 7. **Bright Data Integration** (`src/lib/brightdata/client.ts` + `unlocker.ts` + `google-search.ts` + `details.ts`)
| Function | CLI Command | Purpose |
|----------|-------------|---------|
| `createScraper(url, desc)` | `bdata scraper create "url" "desc" --json` | Creates new AI-generated scraper |
| `runScraper(id, url)` | `bdata scraper run <id> "url" --json` | Executes scraper, returns structured data |
| `healScraper(id, reason)` | `bdata scraper heal <id> "reason" --json` | Requests AI fix for broken scraper |
| `approveScraper(id)` | `bdata scraper approve <id> --json` | Approves AI-generated fix |
| `scrapeHtml(url, args)` | `bdata scrape "url" --format html ...` | Web Unlocker: raw HTML for search & detail scrape |

- **Google search modules**: `offers_grid` (direct retailer links, merchant via `data-report-feedback-about-context`, price via `aria-label="Current price: ₹X"`) + `carousel` (`<product-viewer-entrypoint` aria-label with name/price/rating/reviews)
- **Detail scrape**: JSON-LD `@type: Product` (name, image, description) + og/meta price fallbacks
- **Shared scraper reuse**: ONE scraper per source_type (AMAZON / FLIPKART / WEB) — all monitors share them; scraper creation is async (never blocks monitor creation); known-good collector IDs reused first

- **Real scraper output format**:
```json
{
  "product_name": "Samsung Galaxy S25 Ultra 512GB",
  "price": {"value": 119999, "currency": "INR", "symbol": "₹"},
  "availability": "In stock",
  "image_url": "https://...",
  "product_url": "https://...",
  "product_page_url": "https://..."
}
```

### 8. **Validation Engine** (`src/lib/validation/engine.ts`)
- Price sanity checks (not 0, not 100x previous)
- Availability enum validation
- Currency consistency
- Change detection (flags >50% jumps for review)
- Returns `VERIFIED` / `UNVERIFIED` / `FAILED`

---

## 🗄️ Database Schema (10 Tables)

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `products` | Product catalog | id, name, brand, model, image_url, specs, variant_count |
| `product_variants` | SKU-level variants | id, product_id, storage, color, sku, price_hint |
| `monitors` | User monitors | id, user_id, product_id, variant_id, country, frequency_minutes, is_active, next_run_at |
| `monitor_sources` | Per-monitor source config | id, monitor_id, source_type, source_name, target_url, country, status, health_score |
| `scraper_collectors` | Bright Data collector mapping | id, monitor_source_id, collector_id, source, target_url, status, config |
| `price_observations` | Scraped price points | id, monitor_id, source_id, price, currency, availability, image_url, product_url, observed_at, validation_status |
| `scrape_runs` | Run audit log | id, monitor_source_id, collector_id, status, items_found, validation_status, duration_ms, error_message |
| `healing_events` | Self-healing history | id, monitor_source_id, collector_id, trigger_reason, healing_request, healing_response, verification_result, status |
| `alerts` | User alert rules | id, monitor_id, email, webhook_url, type, target_price, status |
| `notification_events` | Alert delivery log | id, alert_id, email, webhook_url, type, status, provider, provider_message_id, error |

- **RLS enabled** on all tables
- **Indexes** on foreign keys, `next_run_at`, `observed_at`, `status` columns

---

## 🎨 UI Design System

### Color Palette
- **Primary**: Pulse Blue (`#0ea5e9` → `#0284c7`)
- **Success**: Emerald (`#16a34a`)
- **Warning**: Amber (`#f59e0b`)
- **Danger**: Red (`#dc2626`)
- **Neutral**: Slate scale

### Card Design (New)
```
┌────────────────────────────────────────────┐
│ ████████████████████████████████████████  │  ← 1px gradient top bar
│                                            │
│  📦 Samsung Galaxy S25 Ultra      🟢 Active │
│  Samsung · 512GB / Titanium Silver          │
│                                            │
│  ┌─────────────┐  ┌─────────────────────┐  │
│  │ Sources     │  │ Health     ███████░░ 87% │
│  │ Amazon, FK  │  │ 2/2 healthy            │
│  └─────────────┘  └─────────────────────┘  │
│                                            │
│  ┌──────────────────────────────────────┐  │
│  │ 💰 ₹1,19,999          Last: 2m ago   │  │  ← Gradient highlight card
│  │ ✅ In Stock  🏷️ Amazon  ✅ VERIFIED   │  │
│  └──────────────────────────────────────┘  │
│                                            │
│  [View Details]  [⚡ Run]  [🗑️ Delete]     │
└────────────────────────────────────────────┘
```

---

## 🚀 How to Run

### Development
```bash
# Terminal 1: Next.js dev server
npm run dev
# → http://localhost:3000

# Terminal 2: Background scheduler
npx tsx scripts/scheduler.ts
# → Logs every minute: "[SCHEDULER] Running 2 due monitor(s)..."
```

### Environment Variables (`.env`)
```env
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=PULSE <alerts@yourdomain.com>
BRIGHTDATA_API_KEY=...
```

### Bright Data Setup (One-time)
```bash
# Login
bdata auth login --token <your_token>

# Verify zones exist
bdata zone list
# Need: cli_unlocker (Amazon), cli_browser (Flipkart)

# Test scraper creation
bdata scraper create "https://www.amazon.in/s?k=test" "Extract product data" --json
```

---

## 🏆 Why PULSE Wins the Hackathon

### 1. **True Self-Healing (Not Just Marketing)**
- Most projects: "We have retries" or "We log errors"
- **PULSE**: When Amazon changes `.a-price-whole` to `.price-new`, Bright Data AI:
  1. Detects validation failure
  2. Generates new selector logic
  3. Updates the **live collector** in-place
  4. Next scheduled run works automatically
- **Proof**: Healing events table shows before/after, terminal logs show "SOURCE RECOVERED"

### 2. **Production-Ready Architecture**
- Shared scrapers = cost efficient (1 Amazon scraper for 100 monitors)
- Background scheduler = runs unattended
- Comprehensive audit trail (scrape_runs, healing_events, notification_events)
- RLS + service role separation = secure

### 3. **Real-World Utility**
- **Price drop alerts** → save money
- **Back-in-stock alerts** → buy limited items
- **Webhooks** → integrate with Slack/Notion for team buying
- **Multi-source comparison** → always find best deal

### 4. **Clean, Demo-Friendly UI**
- Dashboard shows health at a glance
- Detail page has charts, calendar, specs
- "Run now" button for live demo
- Empty states guide new users

### 5. **Bright Data Native**
- Uses `bdata` CLI exactly as documented
- Leverages Scraper Studio AI generation
- Uses unlocker/browser zones properly
- Collector reuse = fewer API credits consumed

### 6. **Extensible Foundation**
- Add new sources: create adapter + zone → done
- Add alert types: extend `checkAndTriggerAlerts`
- Add notification channels: add to `sendWebhook`
- Add scheduling: already cron-based

---

## 📁 Key Files Reference

| Area | Files |
|------|-------|
| **Frontend** | `src/app/page.tsx`, `src/app/create/page.tsx`, `src/app/monitors/page.tsx`, `src/app/monitor/[id]/page.tsx` |
| **Components** | `src/components/pulse/monitor-card.tsx`, `src/components/pulse/source-health.tsx`, `src/components/pulse/alert-form.tsx`, `src/components/pulse/price-chart.tsx`, `src/components/pulse/calendar-view.tsx` |
| **API** | `src/app/api/monitors/route.ts`, `src/app/api/monitors/[id]/run/route.ts`, `src/app/api/internal/run-source/route.ts` |
| **Bright Data** | `src/lib/brightdata/client.ts`, `src/lib/brightdata/unlocker.ts`, `src/lib/brightdata/google-search.ts`, `src/lib/brightdata/details.ts`, `src/lib/retailers.ts` |
| **Monitoring** | `src/lib/monitoring/engine.ts` |
| **Healing** | `src/lib/healing/engine.ts` |
| **Alerts** | `src/lib/notifications/alerts.ts` |
| **Validation** | `src/lib/validation/engine.ts`, `src/lib/validation/schemas.ts` |
| **Adapters** | `src/lib/adapters/sources.ts` |
| **Scheduler** | `scripts/scheduler.ts` |
| **Database** | Supabase migrations (via MCP) |

---

## 🔮 Future Enhancements (Post-Hackathon)

1. **Multi-user auth** (Supabase Auth + RLS policies)
2. **Mobile PWA** with push notifications
3. **Price prediction ML** (historical trends → forecast)
4. **Competitor tracking dashboard** (merchant view)
5. **API keys for developers** (public monitor sharing)
6. **Advanced healing** (visual diff viewer in UI)
7. **More sources** (Croma, Reliance Digital, Vijay Sales)

---

## 📝 Summary

**PULSE is a complete, working self-healing price monitor that:**
- ✅ Creates real Bright Data scrapers via CLI
- ✅ Runs automatically in background
- ✅ Validates every price point
- ✅ Self-heals when sites change (AI-powered)
- ✅ Alerts via email + webhooks
- ✅ Beautiful, clean UI for humans
- ✅ Full audit trail for debugging
- ✅ Cost-efficient (shared scrapers)
- ✅ Ready for hackathon demo **right now**

**Run it:** `npm run dev` + `npx tsx scripts/scheduler.ts` → create monitor → watch it heal itself.