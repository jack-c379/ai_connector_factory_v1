// TDD - Section 10: Open Questions & Recommendations
// NEW SECTION - Critical for team discussion (Klaviyo TDD reference)

import { GenerationContext } from '../../agents/base-agent.ts';

export function openQuestionsPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName, selectedVersion } = ctx;

  return `## 10. Open Questions & Final Recommendations

**REFERENCE FORMAT:** This section matches Google DTS TDD open questions format (Klaviyo reference).

Based on the documentation for "${platformName}" (Version: ${selectedVersion}), document open questions for team discussion and final recommendations.

### REQUIRED STRUCTURE:

#### 10.1 Open Questions for Team Discussion

**CRITICAL:** These questions require decisions from stakeholders before implementation begins.

| # | Question | Impact Area | Decision Owner | Priority |
|---|----------|-------------|----------------|----------|
| 1 | Will the user be providing the start date and end date on the UI, or does the start date need to be fetched dynamically from the last successful sync? | UX/Implementation | Product Owner | P0 |
| 2 | Each table in ${platformName} has a relationships object with nested data. Do we need to expand these into separate tables or store as JSON? | Schema Design | Data Team | P0 |
| 3 | For array fields (e.g., tags, custom_properties), should we map as ARRAY<STRING> or serialize to STRING? | Data Format | Data Team | P1 |
| 4 | For amount/currency fields, should we store in cents (INTEGER) or convert to standard decimal format? | Data Format | Data Team | P1 |
| 5 | Do we need to mask/anonymize sensitive data (PII like email, phone) before transfer? | Compliance | Security Team | P0 |
| 6 | Which ${platformName} API version(s) should we support? (v1 stable vs v2 with more features) | Compatibility | Engineering Lead | P0 |
| 7 | Should we expose all ${platformName} objects or limit to commonly used ones for initial release? | Scope | Product Owner | P1 |
| 8 | How should we handle ${platformName} custom objects - static schema or dynamic discovery? | Architecture | Engineering Lead | P1 |
| 9 | What is the expected data volume for target customers? (affects batching strategy) | Performance | Product Owner | P1 |
| 10 | Are there specific encryption or compliance requirements (HIPAA, SOC2, etc.)? | Security | Legal/Security | P0 |

#### 10.2 Technical Decisions Required

| Decision | Options | Recommendation | Rationale | Status |
|----------|---------|----------------|-----------|--------|
| API Implementation | REST Direct vs CData Driver | REST Direct | Full control, no licensing costs | Pending |
| Pagination | Cursor vs Offset | Cursor | Data consistency, resumability | Decided |
| Bulk Threshold | 5K vs 10K records | 10K | Balance API calls vs complexity | Pending |
| Parallelism | Sequential vs Parallel | Parallel (4 threads) | Performance improvement | Pending |
| State Storage | File vs PostgreSQL | PostgreSQL | Durability, queryability | Decided |
| Error Handling | Fail-fast vs Skip | Skip with logging | Resilience for partial sync | Pending |

#### 10.3 Implementation Approach Decision

**REST API vs CData Driver Comparison:**

| Aspect | REST API (Direct) | CData Driver |
|--------|-------------------|--------------|
| Development Effort | High (custom code) | Low (pre-built) |
| Flexibility | High | Limited |
| Performance | Optimized (custom batching) | Overhead |
| Maintenance | Self-managed | Vendor updates |
| Error Handling | Custom, granular | Built-in, generic |
| Rate Limit Control | Full control | Limited control |
| Custom Logic | Yes | No |
| Cost | Free | License required |
| Learning Curve | Steep | Gentle |
| Production Ready | Yes (with testing) | Quick start |

**Recommendation:** Use REST API for production implementation because:
1. Full control over authentication, pagination, and error handling
2. Optimized performance with custom batching and parallel processing
3. No licensing costs or vendor dependencies
4. Better debugging with direct API visibility
5. Future-proof - adapt quickly to API changes

**When to Use CData/SDK Instead:**
- Rapid prototyping (< 2 weeks deadline)
- Limited engineering resources
- Simple requirements (few objects, basic sync)

#### 10.4 Final Preferred Approach

**Recommended Implementation:**

The ${platformName} connector will be developed using direct REST API calls with the following configuration:

| Component | Decision |
|-----------|----------|
| Authentication | API Key mechanism (primary), OAuth 2.0 (optional) |
| User Input | Account ID and corresponding Secret/API Key |
| Pagination | Cursor-based using \`starting_after\` or \`page[cursor]\` parameter |
| Rate Limiting | Exponential backoff with Retry-After header support |
| Error Handling | DTS error code mapping with clear resolution steps |
| Incremental Sync | Use \`updated_at\` or \`modified\` field where available |
| Full Refresh | Supported for all objects |
| Delete Detection | Soft delete flag check where available |

This approach ensures secure, authenticated access to ${platformName} data and enables seamless transfer to BigQuery.

#### 10.5 Success Criteria Recap

| Metric | Target | How to Measure |
|--------|--------|----------------|
| Object coverage | 100% core objects (20+) | Count of synced objects vs documented |
| Data freshness | < 15 minutes | Time since last successful sync |
| Sync reliability | > 99.5% | Successful syncs / total syncs |
| Data accuracy | > 99.9% | Validation checks against source |
| API efficiency | < 50% daily quota | Daily usage tracking |

#### 10.6 Assumptions & Dependencies

**Assumptions:**
1. ${platformName} API is stable and follows semantic versioning
2. Rate limits documented are accurate and up-to-date
3. OAuth tokens can be refreshed without user intervention
4. Historical data is accessible via API (no retention limits blocking)

**Dependencies:**
| Dependency | Type | Owner | Status |
|------------|------|-------|--------|
| ${platformName} API credentials | External | Customer | Required at runtime |
| BigQuery dataset | Internal | Customer | Created on first sync |
| Secret Manager access | Internal | GCP | Pre-configured |
| Cloud Monitoring integration | Internal | Platform | Available |

#### 10.7 Approval Sign-off

| Role | Name | Status | Date |
|------|------|--------|------|
| Tech Lead | [TL Name] | Pending | |
| Product Manager | [PM Name] | Pending | |
| Security Review | [Security Lead] | Pending | |
| Data Architecture | [Data Architect] | Pending | |

> **Note:** This TDD requires sign-off from all stakeholders before implementation begins.`;
}
