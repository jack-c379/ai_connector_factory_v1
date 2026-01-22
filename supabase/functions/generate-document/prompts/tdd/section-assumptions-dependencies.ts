// TDD - Section 12: Technical Assumptions & Dependencies
// CData driver, API access, and module dependencies

import { GenerationContext } from '../../agents/base-agent.ts';

export function tddAssumptionsDependenciesPrompt(ctx: GenerationContext): string {
  const { platformName, selectedVersion } = ctx;

  return `## 12. Technical Assumptions & Dependencies

**REFERENCE FORMAT:** Match Google DTS TDD format (HubSpot/Klaviyo reference).

Document all technical assumptions and dependencies for "${platformName}" connector implementation.

Write detailed content (500+ words) including:

### 12.1 CData Driver Assumptions

| Assumption | Description | Validation Required | Risk |
|------------|-------------|---------------------|------|
| Driver availability | CData ${platformName} driver exists | Check CData catalog | High - may need REST implementation |
| API coverage | Driver supports all required endpoints | Test against API | Medium - may need custom queries |
| Pagination support | Driver handles cursor/offset pagination | Integration test | High - affects large datasets |
| Rate limit handling | Driver respects API rate limits | Load test | Medium - may need wrapper |
| OAuth support | Driver supports OAuth 2.0 flow | Auth flow test | Medium - may need custom auth |

### 12.2 CData Driver Configuration

\`\`\`properties
# ${platformName} CData Driver Configuration

# Connection
jdbc.driver=cdata.jdbc.${platformName.toLowerCase()}.${platformName}Driver
jdbc.url=jdbc:${platformName.toLowerCase()}:AuthScheme=OAuth;

# Authentication (OAuth)
OAuth.ClientId=${'{'}CLIENT_ID{'}'}
OAuth.ClientSecret=${'{'}CLIENT_SECRET{'}'}
OAuth.RefreshToken=${'{'}REFRESH_TOKEN{'}'}

# Authentication (API Key)
# APIKey=${'{'}API_KEY{'}'}

# Performance
MaxRows=100000
Pagesize=100
Timeout=300

# Logging
Logfile=/var/log/cdata/${platformName.toLowerCase()}.log
Verbosity=3
\`\`\`

### 12.3 API Access Assumptions

| Endpoint Category | Assumption | Verification |
|-------------------|------------|--------------|
| List endpoints | Support pagination | Test with limit parameter |
| Get endpoints | Support by ID lookup | Test single record fetch |
| Metadata | Schema discoverable | Test describe endpoints |
| Timestamps | All objects have updated_at | Check field availability |
| Bulk API | Available for large exports | Check API documentation |

### 12.4 JdbcConnector Module Dependencies

| Module | Version | Purpose | Status |
|--------|---------|---------|--------|
| com.google.dts:jdbc-connector | 2.x | Base connector framework | Available |
| com.google.dts:connector-common | 2.x | Shared utilities | Available |
| com.google.cloud:bigquery | 2.x | BigQuery client | Available |
| com.google.cloud:secretmanager | 2.x | Credentials | Available |
| cdata:cdata-jdbc-${platformName.toLowerCase()} | Latest | API driver | License required |

### 12.5 Required API Permissions/Scopes

| Scope/Permission | Purpose | Required |
|------------------|---------|----------|
| read:all | Read all objects | Yes |
| read:contacts | Read contacts | Yes |
| read:companies | Read companies | Yes |
| read:deals | Read deals/opportunities | Yes |
| read:activities | Read activities/events | Yes |
| read:custom_objects | Read custom objects | If supported |

**Note:** Document actual ${platformName} OAuth scopes from their documentation.

### 12.6 Infrastructure Dependencies

\`\`\`mermaid
flowchart LR
    subgraph "Required"
        A[Cloud Run]
        B[BigQuery]
        C[Secret Manager]
        D[Cloud Logging]
    end

    subgraph "Recommended"
        E[Cloud Monitoring]
        F[Cloud Scheduler]
        G[VPC-SC]
    end

    subgraph "External"
        H[${platformName} API]
        I[CData License Server]
    end

    A --> H
    A --> I
    A --> B
    A --> C
    A --> D
    A --> E
    F --> A
\`\`\`

### 12.7 Version Compatibility Matrix

| Component | Min Version | Recommended | Max Tested |
|-----------|-------------|-------------|------------|
| Java | 11 | 17 | 21 |
| CData Driver | 23.x | Latest | 24.x |
| JdbcConnector | 2.0 | 2.x | 2.x |
| ${platformName} API | ${selectedVersion} | ${selectedVersion} | Latest |

### 12.8 Network Requirements

| Requirement | Value | Notes |
|-------------|-------|-------|
| Outbound HTTPS | Port 443 | To ${platformName} API |
| DNS resolution | ${platformName} domains | API endpoints |
| TLS version | 1.2+ | 1.3 preferred |
| Connection timeout | 30s | Configurable |
| Read timeout | 300s | For bulk operations |

### 12.9 Dependency Risk Assessment

| Dependency | Risk Level | Impact | Mitigation |
|------------|------------|--------|------------|
| CData Driver | Medium | Connector functionality | REST fallback plan |
| ${platformName} API | Low | Data availability | Monitor status page |
| OAuth flow | Low | Authentication | API key fallback |
| Rate limits | Medium | Throughput | Proactive throttling |

### 12.10 Pre-Implementation Checklist

- [ ] CData driver license obtained
- [ ] ${platformName} API sandbox access confirmed
- [ ] OAuth app registered with required scopes
- [ ] Test account with sample data available
- [ ] API rate limits documented
- [ ] All target objects accessible via API
- [ ] Timestamp fields confirmed for incremental sync

> **Sources:** Cite CData driver documentation and ${platformName} API requirements`;
}
