// TDD - Section 8: Implementation Approach

import { GenerationContext } from '../../agents/base-agent.ts';

export function implementationApproachPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName, selectedVersion } = ctx;

  return `## 8. Implementation Approach

Based on the documentation for "${platformName}" (Version: ${selectedVersion}), provide final implementation recommendations with trade-off analysis.

Technical Details:
${JSON.stringify(extractedData.technicalDetails || {}, null, 2)}

### Required Output Structure:

#### 8.1 Implementation Options Comparison

| Aspect | REST API (Direct) | CData Driver | SDK |
|--------|-------------------|--------------|-----|
| Development Effort | High | Low | Medium |
| Flexibility | High | Low | Medium |
| Performance | Optimized | Overhead | Good |
| Maintenance | Self-managed | Vendor updates | Vendor updates |
| Error Handling | Custom | Built-in | Built-in |
| Rate Limit Control | Full | Limited | Limited |
| Custom Logic | Yes | No | Limited |
| Cost | Free | License | Usually free |
| Learning Curve | Steep | Gentle | Medium |
| Production Ready | Yes | Quick start | Yes |

#### 8.2 Recommended Approach

**Primary Recommendation: REST API (Direct Implementation)**

**Rationale:**
1. **Full control** over authentication, pagination, and error handling
2. **Optimized performance** with custom batching and parallel processing
3. **No licensing costs** or vendor dependencies
4. **Better debugging** with direct API visibility
5. **Future-proof** - adapt quickly to API changes

**When to Use CData/SDK Instead:**
- Rapid prototyping (< 2 weeks deadline)
- Limited engineering resources
- Simple requirements (few objects, basic sync)
- Vendor provides managed connector

#### 8.3 Architecture Decision

\`\`\`mermaid
flowchart TB
    subgraph "Recommended Architecture"
        A[Configuration] --> B[Auth Manager]
        B --> C{API Type}
        C -->|< 10K records| D[REST Client]
        C -->|>= 10K records| E[Bulk Client]

        D --> F[Rate Limiter]
        E --> F

        F --> G[Response Handler]
        G --> H[Data Transformer]
        H --> I[Batch Manager]
        I --> J[Destination Writer]

        K[State Manager] --> D
        K --> E
        J --> K

        L[Error Handler] --> D
        L --> E
        L --> G
    end
\`\`\`

#### 8.4 Implementation Phases

| Phase | Duration | Deliverables | Dependencies |
|-------|----------|--------------|--------------|
| 1. Foundation | 1 week | Auth, HTTP client, config | API credentials |
| 2. Core Objects | 2 weeks | Account, Contact, Transaction | Phase 1 |
| 3. Incremental Sync | 1 week | Watermarks, delete detection | Phase 2 |
| 4. Bulk Support | 1 week | Bulk API, parallel processing | Phase 2 |
| 5. Testing | 1 week | Unit, integration, E2E tests | Phase 4 |
| 6. Production | 1 week | Monitoring, alerting, docs | Phase 5 |

#### 8.5 Critical Implementation Decisions

| Decision | Options | Recommendation | Rationale |
|----------|---------|----------------|-----------|
| Pagination | Cursor vs Offset | **Cursor** | Data consistency |
| Bulk threshold | 5K vs 10K | **10K records** | Balance API calls vs complexity |
| Parallelism | Sequential vs Parallel | **Parallel (4 threads)** | Performance |
| State storage | File vs Database | **Database (PostgreSQL)** | Durability, queries |
| Error handling | Fail-fast vs Skip | **Skip with logging** | Resilience |
| Schema discovery | Dynamic vs Static | **Hybrid** | Flexibility with fallback |

#### 8.6 Risk Mitigation

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| API rate limits | High | Medium | Proactive throttling, Bulk API |
| Token expiration | High | Low | 5-min early refresh |
| Schema changes | Medium | High | Version detection, alerts |
| Large data volume | Medium | Medium | Date-based batching |
| Network instability | Low | Medium | Retry with exponential backoff |

#### 8.7 Monitoring & Observability

**Key Metrics to Track:**
| Metric | Type | Alert Threshold |
|--------|------|-----------------|
| sync_duration_seconds | Histogram | > 2x baseline |
| records_extracted_total | Counter | < expected count |
| api_errors_total | Counter | > 5% error rate |
| rate_limit_hits | Counter | > 10/minute |
| auth_refresh_count | Counter | > 5/hour |

**Dashboards:**
1. Sync health overview
2. API performance metrics
3. Error analysis
4. Data freshness tracking

#### 8.8 Final Recommendations

**DO:**
1. Use REST API for real-time, Bulk API for large syncs
2. Implement cursor-based pagination everywhere
3. Store state in durable storage (PostgreSQL)
4. Add comprehensive error handling with DTS error codes
5. Monitor all API calls with request IDs
6. Implement circuit breakers for downstream failures

**DON'T:**
1. Hard-code credentials (use secrets manager)
2. Ignore rate limit headers (always respect Retry-After)
3. Skip checkpointing (commit every 5-10K records)
4. Use offset pagination (cursor is more reliable)
5. Retry non-retryable errors (400, 403, 404)

#### 8.9 Configurables (Connector Parameters)

The ${platformName} connector will accept the following configuration parameters:

| Parameter Name | Details | Type | Required |
|----------------|---------|------|----------|
| Secret/API Key | The Secret API Key for authenticating with ${platformName} | Textbox (masked) | Yes |
| Account ID | ${platformName} account identifier | Textbox | Yes |
| Sync All Accounts | Toggle to sync all connected accounts (default TRUE) | Radio Button | Yes |
| Created-Start | Fetch records starting from this date | Calendar | Optional |
| Created-End | Fetch records until this date | Calendar | Optional |
| Browse/Objects | Select objects to transfer (e.g., Customers, Payments) | Multi-select | Yes |
| Batch Size | Number of records per request (default 100) | Hidden | Optional |
| Filter Criteria | Additional filter criteria for data selection | Hidden | Optional |

#### 8.10 System Limitations & Key Highlights

**API Version Constraints:**
- REST API v1 is stable and widely supported
- REST API v2 may offer advanced features but is still evolving
- Some drivers (e.g., CData) only support v1

**Pagination & Batching Limitations:**
- ${platformName} does not support parallel record fetch for any given object
- Max records per call is typically 100
- Cursor-based pagination required for consistency

**Data Retention:**
- Some data (e.g., events, balance transactions) may only be available for 90 days
- Historical data beyond retention period requires manual backfill

**Rate Limit Considerations:**
- API rate limits enforced per account/key
- Exceeding limits returns 429 errors
- Retry-After header should always be respected

#### 8.11 Open Questions for Team Discussion

| # | Question | Impact | Decision Needed By |
|---|----------|--------|-------------------|
| 1 | Should we expose all ${platformName} objects or limit to commonly used ones? | Scope | Product Owner |
| 2 | For amount fields, should we store in cents or convert to standard currency? | Data Format | Data Team |
| 3 | Do we need to mask/anonymize sensitive data (PII) before transfer? | Compliance | Security Team |
| 4 | Are there specific encryption or compliance requirements? | Security | Legal/Security |
| 5 | Which API version(s) should we support? | Compatibility | Engineering Lead |

#### 8.12 Final Preferred Approach

**Recommended Implementation:**
The ${platformName} connector will be developed using direct REST API calls with the following configuration:
- **Authentication:** API Key mechanism
- **Users provide:** Account ID and corresponding Secret/API Key
- **Pagination:** Cursor-based using starting_after parameter
- **Rate limiting:** Exponential backoff with Retry-After header support
- **Error handling:** DTS error code mapping with clear resolution steps

This approach ensures secure, authenticated access to ${platformName} data and enables seamless transfer to BigQuery.

#### 8.13 Success Criteria

| Metric | Target | Measurement |
|--------|--------|-------------|
| Object coverage | 100% core objects | Count of synced objects |
| Data freshness | < 15 minutes | Time since last sync |
| Sync reliability | > 99.5% | Successful syncs / total |
| Data accuracy | > 99.9% | Validation checks |
| API efficiency | < 50% quota | Daily usage tracking |`;
}
