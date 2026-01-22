// PRD - Section 8: Assumptions & Dependencies
// External system dependencies and integration assumptions

import { GenerationContext } from '../../agents/base-agent.ts';

export function assumptionsDependenciesPrompt(ctx: GenerationContext): string {
  const { platformName, selectedVersion } = ctx;

  return `## 8. Assumptions & Dependencies

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Document all assumptions and dependencies for the "${platformName}" connector development.

Write detailed content (500+ words) including:

### 8.1 Technical Assumptions

| ID | Assumption | Risk if Invalid | Validation Method |
|----|------------|-----------------|-------------------|
| TA-01 | ${platformName} API remains stable | Medium - requires rework | Monitor API changelog |
| TA-02 | API supports pagination for large datasets | High - affects scalability | Verify in docs |
| TA-03 | Timestamp fields available for incremental sync | High - may need full refresh | Test endpoints |
| TA-04 | Rate limits are sufficient for DTS workloads | Medium - affects throughput | Calculate requirements |
| TA-05 | Schema is discoverable via API | Medium - may need hardcoding | Test metadata endpoints |

### 8.2 Business Assumptions

| ID | Assumption | Risk if Invalid | Mitigation |
|----|------------|-----------------|------------|
| BA-01 | Customer demand justifies development | High - wasted resources | Validate with PM/GTM |
| BA-02 | ${platformName} customer base overlaps with GCP | Medium - limited adoption | Market research |
| BA-03 | Competitors don't significantly advance | Low - continuous improvement | Competitive monitoring |

### 8.3 External Dependencies

#### 8.3.1 ${platformName} Platform Dependencies

| Dependency | Type | Version | Risk | Mitigation |
|------------|------|---------|------|------------|
| ${platformName} REST API | API | ${selectedVersion} | API deprecation | Version monitoring |
| ${platformName} OAuth | Auth | 2.0 | Auth changes | Token refresh logic |
| ${platformName} Webhooks | Optional | N/A | Not available | Polling fallback |
| ${platformName} Bulk API | Optional | Check if available | Limited throughput | Batch requests |

#### 8.3.2 Google Cloud Dependencies

| Dependency | Service | Purpose | Fallback |
|------------|---------|---------|----------|
| BigQuery | Data warehouse | Target destination | None (required) |
| Cloud Scheduler | Job scheduling | Sync orchestration | Manual triggers |
| Secret Manager | Credential storage | Secure key storage | None (required) |
| Cloud Monitoring | Observability | Alerting/dashboards | Basic logging |
| VPC-SC | Security | Network isolation | Public endpoint |

#### 8.3.3 Internal Dependencies

| Dependency | Team/Service | Purpose | Status |
|------------|--------------|---------|--------|
| DTS Platform | DTS Core Team | Connector framework | Available |
| JdbcConnector Module | DTS Team | Connector base | Available |
| CData Driver | CData | API abstraction | License required |
| Schema Registry | DTS Team | Schema management | Available |

### 8.4 API Version Requirements

| Component | Required Version | Current Version | Notes |
|-----------|------------------|-----------------|-------|
| ${platformName} API | ${selectedVersion} | Verify current | Document breaking changes |
| OAuth Specification | 2.0 | 2.0 | PKCE recommended |
| JSON Schema | Draft-07 | Draft-07 | For validation |

### 8.5 Dependency Diagram

\`\`\`mermaid
flowchart TB
    subgraph "External"
        PLAT[${platformName} API]
        AUTH[${platformName} Auth]
    end

    subgraph "DTS Platform"
        CORE[DTS Core]
        JDBC[JdbcConnector]
        CDATA[CData Driver]
    end

    subgraph "Google Cloud"
        BQ[BigQuery]
        SM[Secret Manager]
        MON[Cloud Monitoring]
        SCHED[Cloud Scheduler]
    end

    PLAT --> CDATA
    AUTH --> CDATA
    CDATA --> JDBC
    JDBC --> CORE
    CORE --> BQ
    CORE --> SM
    CORE --> MON
    SCHED --> CORE
\`\`\`

### 8.6 Constraints

| Constraint | Description | Impact |
|------------|-------------|--------|
| API Rate Limits | ${platformName} enforces request limits | Throttling required |
| Data Retention | Historical data may have limits | Document retention policy |
| OAuth Scopes | Limited to read-only for DTS | Cannot write back |
| Network Egress | Data transfer costs apply | Cost consideration |

### 8.7 Validation Checklist

- [ ] ${platformName} API access confirmed
- [ ] Rate limits documented and acceptable
- [ ] All required objects have timestamp fields
- [ ] OAuth flow tested in sandbox
- [ ] Bulk API availability confirmed (if needed)
- [ ] GCP project dependencies configured

> **Sources:** Cite ${platformName} API documentation and Google Cloud documentation`;
}
