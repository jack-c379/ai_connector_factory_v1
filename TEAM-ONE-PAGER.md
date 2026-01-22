# DTS Connector Documentation Generator

## What We Built

An AI-powered system that automatically generates **Google DTS-quality** connector documentation from API documentation URLs. Instead of manually writing PRDs, TDDs, and implementation guides (which takes weeks), this tool generates all documents in **under 30 minutes**.

---

## The Problem We Solved

| Manual Process | Automated Process |
|----------------|-------------------|
| Read API docs for days | Paste URL, click generate |
| Write PRD (1-2 weeks) | PRD generated in ~8 min |
| Write TDD (1-2 weeks) | TDD generated in ~10 min |
| Write Implementation Guide (1 week) | RUD generated in ~8 min |
| Cross-reference & validate (days) | Auto-verification in ~2 min |
| **Total: 4-6 weeks** | **Total: ~30 minutes** |

---

## Documents Generated

```
┌─────────────────────────────────────────────────────────────────┐
│                    INPUT: API Documentation URL                  │
│              (e.g., https://docs.stripe.com/api)                │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌──────────────────┬──────────────────┬──────────────────┬────────────────┐
│   System Analysis │       PRD        │       TDD        │      RUD       │
│   (10 sections)   │  (12 sections)   │  (13 sections)   │ (10 sections)  │
├──────────────────┼──────────────────┼──────────────────┼────────────────┤
│ • Platform Overview│ • Executive Sum │ • Authentication │ • Auth Guide   │
│ • Authentication  │ • Problem Statement│ • Supported Objects│ • Object Discovery│
│ • API Architecture│ • Goals & Objectives│ • Fetching Methods│ • Pagination   │
│ • API Objects    │ • Competitive    │ • Data Type Mapping│ • Rate Limits  │
│ • Pagination     │ • User Stories   │ • Rate Limits    │ • Incremental Sync│
│ • Error Handling │ • Functional Reqs│ • Error Handling │ • Error Retry  │
│ • Data Types     │ • Technical Reqs │ • Batching       │ • Data Types   │
│ • Sync Strategies│ • API Integration│ • Implementation │ • Sandbox/Prod │
│ • Connector Design│ • Assumptions   │ • Partitioning   │ • Object Reference│
│ • Recommendations│ • Success Metrics│ • Open Questions │ • Troubleshooting│
│                  │ • Timeline       │ • Architecture   │                │
│                  │ • Risks          │ • Dependencies   │                │
│                  │                  │ • DDL Handling   │                │
└──────────────────┴──────────────────┴──────────────────┴────────────────┘
```

---

## How It Works

```
  USER                           SYSTEM                              OUTPUT
   │                               │                                   │
   │  1. Paste API docs URL        │                                   │
   │  2. Enter API keys            │                                   │
   │  3. Select doc types          │                                   │
   │──────────────────────────────>│                                   │
   │                               │                                   │
   │                               │  ┌─────────────────────────────┐  │
   │                               │  │ PHASE 1: URL Extraction     │  │
   │                               │  │ • Scrape documentation      │  │
   │                               │  │ • Extract API objects       │  │
   │                               │  │ • Parse endpoints, auth     │  │
   │                               │  │ • Detect rate limits        │  │
   │                               │  └─────────────────────────────┘  │
   │                               │                                   │
   │                               │  ┌─────────────────────────────┐  │
   │                               │  │ PHASE 2: AI Generation      │  │
   │                               │  │ • Generate each section     │  │
   │                               │  │ • Use Google DTS prompts    │  │
   │                               │  │ • Include real values       │  │
   │                               │  │ • Add mermaid diagrams      │  │
   │                               │  └─────────────────────────────┘  │
   │                               │                                   │
   │                               │  ┌─────────────────────────────┐  │
   │                               │  │ PHASE 3: Verification       │  │
   │                               │  │ • Cross-reference check     │  │
   │                               │  │ • Validate code syntax      │  │
   │                               │  │ • Check for hallucinations  │  │
   │                               │  │ • Calculate quality score   │  │
   │                               │  └─────────────────────────────┘  │
   │                               │                                   │
   │                               │───────────────────────────────────>│
   │                                                                    │
   │                                         ┌──────────────────────────┤
   │                                         │ • 4 Complete Documents   │
   │                                         │ • Quality Score (0-100)  │
   │<────────────────────────────────────────│ • Download as PDF/MD     │
   │                                         └──────────────────────────┘
```

---

## Quality Standards (Google DTS Level)

Every generated document follows these requirements:

| Requirement | What It Means |
|-------------|---------------|
| **Platform-Specific Content** | Real endpoints, real rate limits, real auth URLs - no placeholders |
| **20-50+ Objects** | Comprehensive object coverage matching mature platforms |
| **Per-Endpoint Rate Limits** | Different endpoints = different limits documented |
| **Complete Data Type Mappings** | All platform types mapped to BigQuery types |
| **Partitioning Strategy** | Every entity with filterable/partitionable status |
| **Source Citations** | Links to actual documentation referenced |
| **Mermaid Diagrams** | ERDs, sequence diagrams, flowcharts included |
| **Java Code Examples** | Compilable code with proper error handling |

---

## Technology Stack

| Component | Technology | Purpose |
|-----------|------------|---------|
| **Frontend** | Next.js + React | Web UI for job submission & viewing |
| **Backend** | Supabase Edge Functions | Serverless document generation |
| **Database** | Supabase PostgreSQL | Job tracking, caching, checkpoints |
| **Extraction AI** | Groq (Llama 3.3 70B) | Fast URL content parsing |
| **Generation AI** | Anthropic Claude | High-quality section generation |

---

## Key Features

| Feature | Benefit |
|---------|---------|
| **Chunked Generation** | Handles large documents without timeouts |
| **Resume Capability** | If a job fails, it picks up exactly where it left off |
| **Rolling Context** | Maintains consistency across all sections |
| **24hr URL Caching** | Same URL = instant restart, no re-scraping |
| **Cross-Document Dependencies** | TDD knows what PRD said, RUD knows what TDD said |
| **Quality Scoring** | 0-100 score with specific issues flagged |
| **Real-time Progress** | Watch each section generate live |

---

## Sample Output Quality

**Before (Manual):**
```
Rate Limits: TBD - need to check API docs
Objects: Customers, Orders, Products (incomplete list)
Authentication: OAuth 2.0 (no implementation details)
```

**After (Generated):**
```
### Rate Limits by Endpoint
| Endpoint | Burst Limit | Sustained | Daily Quota | Headers |
|----------|-------------|-----------|-------------|---------|
| /v1/customers | 100/s | 1000/min | Unlimited | X-RateLimit-Limit |
| /v1/charges | 100/s | 1000/min | Unlimited | X-RateLimit-Remaining |
| /v1/payouts | 25/s | 250/min | 10,000/day | Retry-After |
...50+ more rows...

### Authentication Implementation
```java
public class StripeAuthClient {
    private static final String TOKEN_URL = "https://connect.stripe.com/oauth/token";
    // Full implementation with error handling, token refresh...
}
```
```

---

## Getting Started

1. **Access the Web UI** at your deployment URL
2. **Paste** the API documentation URL (e.g., `https://docs.stripe.com/api`)
3. **Enter** your Anthropic & Groq API keys
4. **Select** document types (System Analysis, PRD, TDD, RUD)
5. **Click Generate** and watch the progress
6. **Download** completed documents as PDF or Markdown

---

## What This Means for the Team

| Before | After |
|--------|-------|
| Spend weeks reading documentation | AI extracts everything in minutes |
| Write boilerplate sections manually | Focus on review and refinement |
| Miss edge cases and details | Comprehensive coverage guaranteed |
| Inconsistent document formats | Standardized Google DTS format |
| Start from scratch each time | Build on AI-generated foundation |

**The tool doesn't replace your expertise - it gives you a 90% complete first draft so you can focus on the 10% that requires human judgment.**

---

## Architecture Summary

```
┌─────────────────────────────────────────────────────────────────┐
│                         WEB INTERFACE                           │
│                    (Next.js + React)                            │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    SUPABASE EDGE FUNCTION                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │   Scraper   │  │    LLM      │  │        Agents           │ │
│  │   Service   │  │   Service   │  │  System Analysis        │ │
│  │             │  │             │  │  PRD, TDD, RUD          │ │
│  │  URL→JSON   │  │ Claude+Groq │  │  Verification           │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │   Chunk     │  │ Checkpoint  │  │      45+ Prompts        │ │
│  │   Service   │  │   Service   │  │   (DTS Quality)         │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    SUPABASE DATABASE                            │
│         jobs │ progress │ chunks │ checkpoints │ cache         │
└─────────────────────────────────────────────────────────────────┘
```

---

## Questions?

Contact: [Your contact info]

Last Updated: January 2026
