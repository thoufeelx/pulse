# PULSE

> Keep watching. We'll handle the web.

Product monitoring platform with self-healing web data via Bright Data. Track product prices across Amazon and Flipkart — when websites change their structure, PULSE automatically detects the failure and recovers.

## Stack

- **Frontend**: Next.js 14, TypeScript, Tailwind CSS, shadcn/ui, Recharts
- **Backend**: Next.js API Routes
- **Database**: Supabase (PostgreSQL)
- **Scraping**: Bright Data Scraper Studio
- **Email**: Resend

## Setup

```bash
cp .env.example .env   # Fill in your credentials
npm install
npm run dev            # http://localhost:3000
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key |
| `BRIGHTDATA_API_KEY` | Bright Data API key |
| `BRIGHTDATA_BASE_URL` | Bright Data API base URL |
| `RESEND_API_KEY` | Resend API key |
| `RESEND_FROM_EMAIL` | Sender email for alerts |

## Commands

```bash
npm run dev            # Development server
npm run build          # Production build
npm run start          # Production server
npm run lint           # Lint
npm run monitor:run    # Run all active monitors once
npm run monitor:worker # Start continuous monitoring worker
```

## Architecture

```
src/
├── app/                 # Next.js pages + API routes
├── components/          # UI + Pulse components
├── lib/
│   ├── adapters/        # Amazon + Flipkart source adapters
│   ├── brightdata/      # Bright Data API client
│   ├── db/              # Supabase client
│   ├── healing/         # Self-healing engine
│   ├── monitoring/      # Monitor run pipeline
│   ├── notifications/   # Resend email alerts
│   ├── products/        # Product catalog
│   └── validation/      # Zod schemas
└── types/               # TypeScript types
```

## Self-Healing Flow

1. Scraper returns invalid data
2. Validation engine detects failure
3. Healing engine invokes Bright Data repair
4. Same collector re-runs
5. Data validated again
6. Monitoring continues automatically
