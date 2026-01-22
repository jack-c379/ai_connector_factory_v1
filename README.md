# Connector Factory - URL Documentation Generator

An AI-powered platform that transforms API documentation websites into comprehensive technical documents (System Analysis, PRD, TDD) for connector development.

## Features

- **Intelligent URL Extraction** - Crawls and structures API documentation automatically
- **Multi-Agent Document Generation** - Specialized AI agents for each document type
- **Section-by-Section Processing** - Chunked generation for reliability
- **Checkpoint/Resume** - Automatic recovery from failures
- **Real-time Progress** - Live updates via WebSocket
- **Quality Validation** - Automated verification with hallucination detection

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS |
| Backend | Supabase Edge Functions (Deno) |
| Database | PostgreSQL with Realtime |
| AI | Anthropic Claude (generation), Groq Llama (extraction) |
| Hosting | Vercel (frontend), Supabase (backend) |

## Prerequisites

- Node.js 18+
- npm or yarn
- Supabase account (free tier works)
- Anthropic API key
- Groq API key

## Quick Start

### 1. Clone the repository

```bash
git clone https://github.com/hiteshgautam-CS/ConnectorFactory.git
cd ConnectorFactory
```

### 2. Install dependencies

```bash
cd apps/web
npm install
```

### 3. Set up environment variables

```bash
cp .env.local.example .env.local
```

Edit `.env.local` with your credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_EDGE_FUNCTION_URL=https://your-project.supabase.co/functions/v1
```

### 4. Set up Supabase

1. Create a new Supabase project at [supabase.com](https://supabase.com)
2. Run the database migrations:

```bash
cd supabase
npx supabase login
npx supabase link --project-ref your-project-ref
npx supabase db push
```

3. Deploy the Edge Function:

```bash
npx supabase functions deploy generate-document
```

### 5. Run the development server

```bash
cd apps/web
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
ConnectorFactory/
├── apps/web/                    # Next.js Frontend
│   ├── app/
│   │   ├── page.tsx             # Home page with GenerationForm
│   │   ├── jobs/[jobId]/        # Job progress & results page
│   │   └── api/jobs/            # API routes for orchestration
│   ├── components/              # React components
│   │   ├── GenerationForm.tsx   # URL input form
│   │   ├── JobProgress.tsx      # Progress display
│   │   └── DocumentPreview.tsx  # Document viewer
│   └── lib/
│       ├── hooks/               # Custom React hooks
│       ├── supabase/            # Supabase client setup
│       └── types.ts             # TypeScript definitions
│
├── supabase/
│   ├── functions/
│   │   └── generate-document/   # Main Edge Function
│   │       ├── agents/          # AI agents (SA, PRD, TDD, Verification)
│   │       ├── services/        # LLM, Scraper, Progress services
│   │       └── prompts/         # Section-specific prompts
│   └── migrations/              # Database schema
│
└── docs/
    └── diagrams/                # Architecture diagrams
```

## Document Types Generated

| Document | Sections | Purpose |
|----------|----------|---------|
| **System Analysis** | 10 | Technical evaluation of source platform APIs |
| **PRD** | 12 | Business requirements and specifications |
| **TDD** | 13 | Implementation design and architecture |
| **Verification** | 1 | Quality validation with hallucination detection |

## Architecture Overview

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Next.js App   │────▶│  API Routes     │────▶│  Edge Function  │
│   (Vercel)      │     │  /api/jobs/*    │     │  (Supabase)     │
└─────────────────┘     └─────────────────┘     └─────────────────┘
        │                                               │
        │                                               ▼
        │                                       ┌───────────────┐
        │                                       │   AI Models   │
        │                                       │ Claude + Groq │
        │                                       └───────────────┘
        │                                               │
        ▼                                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Supabase PostgreSQL                         │
│              (jobs, progress, checkpoints, cache)                │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    ┌─────────────────┐
                    │    Realtime     │
                    │   (WebSocket)   │
                    └─────────────────┘
```

## Environment Variables

### Frontend (apps/web/.env.local)

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key |
| `SUPABASE_ANON_KEY` | Server-side Supabase key |
| `NEXT_PUBLIC_EDGE_FUNCTION_URL` | Edge function base URL |

### Edge Function (set in Supabase Dashboard)

API keys are passed from the frontend at runtime (stored in browser sessionStorage).

## Deployment

### Frontend (Vercel)

```bash
cd apps/web
npx vercel --prod
```

### Edge Functions (Supabase)

```bash
cd supabase
npx supabase functions deploy generate-document
```

## Usage

1. Open the application in your browser
2. Enter your Anthropic and Groq API keys
3. Paste a URL to API documentation (e.g., HubSpot, Stripe, Shopify docs)
4. Select document types to generate
5. Click "Generate" and watch real-time progress
6. Download generated documents when complete

## Development

### Run locally

```bash
# Terminal 1: Frontend
cd apps/web && npm run dev

# Terminal 2: Edge Functions (optional, for local testing)
cd supabase && npx supabase functions serve
```

### Run linting

```bash
cd apps/web && npm run lint
```

### Type checking

```bash
cd apps/web && npm run type-check
```

## Additional Documentation

- [TECHNICAL_HANDOVER_DOCUMENT.md](./TECHNICAL_HANDOVER_DOCUMENT.md) - Comprehensive technical documentation
- [docs/diagrams/](./docs/diagrams/) - Architecture diagrams

## License

Proprietary - Internal Use Only


