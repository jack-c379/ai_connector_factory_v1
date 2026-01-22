# Technical Handover Document

## URL Documentation Generator Platform

---

**Document Classification:** Internal - Technical Reference
**Version:** 2.0 (Condensed)
**Date:** January 9, 2026
**Prepared By:** Platform Engineering Team

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [System Architecture](#2-system-architecture)
3. [Technical Components](#3-technical-components)
4. [Agent System](#4-agent-system)
5. [Frontend Application](#5-frontend-application)
6. [Data Flow](#6-data-flow)
7. [Key Challenges & Solutions](#7-key-challenges--solutions)
8. [Deployment & Operations](#8-deployment--operations)
9. [Quick Reference](#9-quick-reference)

---

## 1. Executive Summary

### 1.1 What It Does

The URL Documentation Generator is an AI-powered platform that transforms API documentation websites into comprehensive technical documents. It automates creation of:

| Document Type | Sections | Purpose |
|--------------|----------|---------|
| **System Analysis** | 10 | Technical evaluation of source platform APIs |
| **PRD** | 12 | Business requirements and specifications |
| **TDD** | 13 | Implementation design and architecture |
| **Verification** | 1 | Quality validation with hallucination detection |

### 1.2 Technology Stack

| Layer | Technologies |
|-------|-------------|
| **Frontend** | Next.js 15, React 19, TypeScript, Tailwind CSS |
| **Hosting** | Vercel (Frontend), Supabase (Backend) |
| **Compute** | Supabase Edge Functions (Deno runtime) |
| **Database** | PostgreSQL with Realtime subscriptions |
| **AI** | Anthropic Claude (generation), Groq Llama (extraction) |

### 1.3 Key Capabilities

- **Intelligent URL Extraction** - Crawls and structures API documentation
- **Multi-Agent Generation** - Specialized AI agents for each document type
- **Section-by-Section Processing** - Chunked generation for timeout resilience
- **Checkpoint/Resume** - Automatic recovery from failures
- **Real-time Progress** - WebSocket-based live updates
- **Quality Validation** - Automated verification with hallucination detection

---

## 2. System Architecture

### 2.1 Architecture Overview

![System Architecture](docs/diagrams/system-architecture.png)

**Component Responsibilities:**

| Component | Responsibility |
|-----------|---------------|
| **Next.js Frontend** | User interface, form handling, progress display |
| **API Routes** | Job creation, orchestration coordination |
| **Edge Function** | Document generation, LLM calls, database updates |
| **PostgreSQL** | Job state, results, checkpoints, caching |
| **Realtime** | WebSocket push for live progress updates |

### 2.2 Database Schema

```sql
-- Core tables (simplified)
jobs                  -- Job state and results
job_progress          -- Section-level progress (Realtime-enabled)
generation_chunks     -- Chunk tracking for resilience
job_checkpoints       -- Resume state after failures
cached_extractions    -- URL content cache (7-day TTL)
```

**Jobs Table Key Fields:**

| Field | Type | Purpose |
|-------|------|---------|
| `status` | TEXT | pending, processing, completed, failed |
| `extracted_data` | JSONB | Structured data from URL |
| `system_analysis_result` | JSONB | Generated System Analysis doc |
| `prd_result` | JSONB | Generated PRD doc |
| `tdd_result` | JSONB | Generated TDD doc |
| `verification_result` | JSONB | Quality validation results |
| `quality_score` | INTEGER | Overall quality (0-100) |

### 2.3 Project Structure

```
url-doc-generator/
├── apps/web/                    # Next.js Frontend
│   ├── app/
│   │   ├── page.tsx             # Home - GenerationForm
│   │   ├── jobs/[jobId]/page.tsx # Job progress & results
│   │   └── api/jobs/            # API routes
│   ├── components/              # React components
│   └── lib/hooks/               # useJobOrchestration, useJobProgress
│
├── supabase/functions/
│   └── generate-document/       # Main Edge Function
│       ├── agents/              # AI agents (SA, PRD, TDD, Verification)
│       ├── services/            # LLM, Scraper, Progress, Quality
│       └── prompts/             # Section-specific prompts
│
└── docs/diagrams/               # Architecture diagrams
```

---

## 3. Technical Components

### 3.1 LLM Service

**File:** `supabase/functions/generate-document/services/llm-service.ts`

| Model | Use Case | Timeout | Max Tokens |
|-------|----------|---------|------------|
| Claude Sonnet 4 | Document generation | 120s | 8,192 |
| Groq Llama | Fast extraction | 30s | 4,096 |

**Key Methods:**
- `generateWithAnthropic(prompt, options)` - High-quality generation
- `extractWithGroq(prompt, options)` - Fast structured extraction
- `parseJsonFromResponse(response)` - Safe JSON parsing

### 3.2 Scraper Service

**File:** `supabase/functions/generate-document/services/scraper-service.ts`

- Fetches HTML with browser-like headers
- Parses with Cheerio, removes noise (scripts, styles, ads)
- Extracts structured elements (headings, tables, code blocks)
- Caches results with 24-hour TTL

### 3.3 Context Service

**File:** `supabase/functions/generate-document/services/context-service.ts`

Manages memory-efficient context (~10K tokens per request):

| Context Type | Tokens | Content |
|--------------|--------|---------|
| Fixed Context | ~4K | Extracted platform data, API specs |
| Rolling Window | ~4K | Last 2 completed chunks |
| Condensed History | ~1K | LLM-generated document summary |
| Cross-Agent Deps | ~1.5K | Summaries from previous agents |

### 3.4 Quality Service

**File:** `supabase/functions/generate-document/services/quality-service.ts`

| Metric | Weight | Checks |
|--------|--------|--------|
| Data Accuracy | 25% | Info matches source, no fabrication |
| Table Quality | 20% | Proper formatting, required columns |
| Code Quality | 20% | Valid syntax, proper language tags |
| Consistency | 20% | Terminology matches across docs |
| Completeness | 15% | All sections present, no placeholders |

**Thresholds:** Pass ≥80, Warning 70-79, Fail <70 (regenerate up to 2x)

---

## 4. Agent System

### 4.1 Agent Hierarchy

![Agent Hierarchy](docs/diagrams/agent-hierarchy.png)

### 4.2 Agent Sections

| Agent | Section Count | Key Sections |
|-------|--------------|--------------|
| **System Analysis** | 10 | Overview, Auth, API Architecture, Objects, Pagination, Errors, Data Types, Sync, Connector Design, Recommendations |
| **PRD** | 12 | Executive Summary, Problem Statement, Goals, Competitive Analysis, User Stories, Functional Reqs, Technical Reqs, API Integration, Assumptions, Success Metrics, Timeline, Risks |
| **TDD** | 13 | Auth, Objects, Fetching, Data Types, Rate Limits, Errors, Batching, Implementation, Partitioning, Open Questions, Architecture, Assumptions, DDL Handling |
| **Verification** | 1 | Data Consistency, Hallucination Detection, Table Validation, Code Syntax, Cross-Reference |

### 4.3 Base Agent Interface

```typescript
abstract class BaseAgent {
    abstract getSections(): AgentSection[];
    abstract buildSectionPrompt(section, context): string;

    async generateSingleSection(jobId, sectionIndex, context): Promise<SectionResult>;
    async generate(jobId, extractedData, dependencies): Promise<AgentResult>;
}

interface AgentResult {
    sections: Array<{ id, title, content, order }>;
    totalTokens: number;
    completedSections: number;
    totalSections: number;
    isComplete: boolean;
}
```

---

## 5. Frontend Application

### 5.1 Frontend Flow

![Frontend Flow](docs/diagrams/frontend-flow.png)

### 5.2 Key Components

| Component | File | Purpose |
|-----------|------|---------|
| **GenerationForm** | `components/GenerationForm.tsx` | URL input, document type selection, API keys |
| **JobProgress** | `components/JobProgress.tsx` | Real-time section progress display |
| **DocumentPreview** | `components/DocumentPreview.tsx` | Tabbed document viewer with export |
| **MarkdownRenderer** | `components/MarkdownRenderer.tsx` | Markdown rendering with syntax highlighting |

### 5.3 useJobOrchestration Hook

**File:** `lib/hooks/useJobOrchestration.ts`

The main orchestration hook that drives document generation:

```typescript
function useJobOrchestration(jobId: string) {
    // State
    job: Job | null;
    steps: OrchestrationStep[];
    progress: number;
    isRunning: boolean;
    isComplete: boolean;
    error: string | null;

    // Actions
    startGeneration(): Promise<void>;
    retryStep(): Promise<void>;
    refetch(): Promise<void>;
}
```

**Agent Section Counts (must match backend):**
```typescript
const AGENT_SECTION_COUNTS = {
    system_analysis: 10,
    prd: 12,
    tdd: 13,
    rud: 8,
    verification: 1,
};
```

**Auto-start Logic:**
```typescript
// Triggers for: pending, processing, pending_retry statuses
if (['pending', 'processing', 'pending_retry'].includes(job.status)) {
    startGeneration();
}
```

### 5.4 API Routes

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/jobs` | POST | Create new job |
| `/api/jobs/[id]/orchestrate` | POST | Execute one generation step |
| `/api/jobs/[id]/retry` | POST | Retry failed job |

**Orchestrate Response:**
```json
{
    "jobId": "uuid",
    "status": "processing",
    "phase": "generation",
    "agentType": "system_analysis",
    "sectionIndex": 3,
    "progress": 35,
    "completedSections": 12,
    "totalSections": 35,
    "nextStep": { "step": "generate", "agentType": "prd" }
}
```

---

## 6. Data Flow

### 6.1 Generation Flow

![Generation Flow](docs/diagrams/generation-flow.png)

### 6.2 Phase Details

| Phase | Description | Duration |
|-------|-------------|----------|
| **1. Job Creation** | User submits form, job created in DB | <1s |
| **2. Extraction** | Scrape URL, Groq analysis, structure data | 20-40s |
| **3. Generation** | Section-by-section generation per agent | 12-20 min |
| **4. Verification** | Quality validation, hallucination check | 30-60s |
| **5. Completion** | Set final status, cleanup checkpoint | <1s |

### 6.3 Frontend Orchestration Loop

```typescript
while (isRunning) {
    // 1. Fetch current job state
    const job = await fetchJob();

    // 2. Find current or next step
    const steps = buildSteps(job);
    const currentStep = steps.find(s => s.status === 'running')
        || steps.find(s => s.status === 'pending');

    // 3. Check completion
    if (!currentStep) { markComplete(); break; }

    // 4. Execute step via API
    const result = await fetch('/api/jobs/{id}/orchestrate', { ... });

    // 5. Handle result
    if (result.status === 'completed') break;
    if (result.error) { markFailed(); break; }

    // 6. Continue
    await delay(1000);
}
```

---

## 7. Key Challenges & Solutions

### 7.1 Edge Function Timeouts

**Problem:** Full document generation exceeded 150s timeout limit.

**Solution:** Section-by-section generation mode.
- Each section completes in 15-30s
- Frontend orchestrates the loop
- Automatic checkpoint/resume

### 7.2 Progress Display Issues

**Problem:** Wrong agent shown as "Processing" due to partial results.

**Solution:** Check section completion, not just result existence:
```typescript
const isAgentComplete = (job, agent) => {
    const result = job[`${agent}_result`];
    if (!result) return false;
    if (result.isComplete) return true;
    return (result.sections?.length || 0) >= AGENT_SECTION_COUNTS[agent];
};
```

### 7.3 Section Count Mismatches

**Problem:** TDD stopped at 8 sections instead of 13.

**Solution:** Align frontend counts with backend agent definitions:
```typescript
// CRITICAL: Must match actual agent implementations
prd: 12,   // Was 10
tdd: 13,   // Was 8
```

### 7.4 Auto-Start Not Triggering

**Problem:** Jobs in "processing" status didn't resume after refresh.

**Solution:** Expand auto-start conditions:
```typescript
// Before: status === 'pending'
// After:
['pending', 'processing', 'pending_retry'].includes(status)
```

---

## 8. Deployment & Operations

### 8.1 Deployment Targets

| Component | Platform | URL |
|-----------|----------|-----|
| Frontend | Vercel | `https://web-omega-two-63.vercel.app` |
| Edge Functions | Supabase | `https://[project].supabase.co/functions/v1` |
| Database | Supabase | PostgreSQL with Realtime |

### 8.2 Environment Variables

**Frontend (.env.local):**
```bash
NEXT_PUBLIC_SUPABASE_URL=https://[project-id].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...
SUPABASE_ANON_KEY=eyJhbGc...
NEXT_PUBLIC_EDGE_FUNCTION_URL=https://[project-id].supabase.co/functions/v1
```

### 8.3 Deployment Commands

```bash
# Frontend
cd apps/web && npm run build && npx vercel --prod

# Edge Functions
cd supabase && supabase functions deploy generate-document

# Database Migrations
supabase db push
```

### 8.4 Monitoring

| Component | Location | Key Metrics |
|-----------|----------|-------------|
| Frontend | Vercel Dashboard | Requests, latency, errors |
| Edge Functions | Supabase → Functions → Logs | Execution time, memory |
| Database | Supabase → Database | Query performance |
| Realtime | Supabase → Realtime | Active connections |

---

## 9. Quick Reference

### 9.1 Key Files

| Purpose | File Path |
|---------|-----------|
| Orchestration Hook | `apps/web/lib/hooks/useJobOrchestration.ts` |
| Orchestration API | `apps/web/app/api/jobs/[jobId]/orchestrate/route.ts` |
| Edge Function Entry | `supabase/functions/generate-document/index.ts` |
| TDD Agent | `supabase/functions/generate-document/agents/tdd-agent.ts` |
| PRD Agent | `supabase/functions/generate-document/agents/prd-agent.ts` |
| LLM Service | `supabase/functions/generate-document/services/llm-service.ts` |

### 9.2 Type Definitions

```typescript
type AgentType = 'system_analysis' | 'prd' | 'tdd' | 'rud' | 'verification';
type JobStatus = 'pending' | 'processing' | 'completed' | 'completed_with_warnings' | 'failed' | 'pending_retry';

interface Job {
    id: string;
    status: JobStatus;
    target_url: string;
    document_types: AgentType[];
    extracted_data?: Record<string, unknown>;
    system_analysis_result?: AgentResult;
    prd_result?: AgentResult;
    tdd_result?: AgentResult;
    verification_result?: VerificationResult;
    quality_score?: number;
}
```

### 9.3 Performance Benchmarks

| Operation | Typical | Max |
|-----------|---------|-----|
| URL Extraction | 20-40s | 60s |
| Single Section | 15-30s | 90s |
| System Analysis (10 sections) | 3-5 min | 8 min |
| PRD (12 sections) | 4-6 min | 10 min |
| TDD (13 sections) | 5-7 min | 12 min |
| **Full Job** | **12-20 min** | **35 min** |

### 9.4 Troubleshooting

| Symptom | Cause | Solution |
|---------|-------|----------|
| Job stuck at 0% | Invalid API keys | Verify keys in browser console |
| Job stuck at extraction | URL blocked/invalid | Try different URL |
| Wrong agent processing | Section count mismatch | Check `AGENT_SECTION_COUNTS` |
| Resume not working | Checkpoint corrupted | Create new job |
| Progress not updating | Realtime disconnected | Refresh page |

---

## Document Control

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2026-01-09 | Initial release |
| 2.0 | 2026-01-09 | Condensed version with diagrams |

---

**End of Document**
