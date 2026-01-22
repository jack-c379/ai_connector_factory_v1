// PRD - Section 5: Functional Requirements

import { GenerationContext } from '../../agents/base-agent.ts';

export function functionalRequirementsPrompt(ctx: GenerationContext): string {
  const { platformName } = ctx;

  return `## 5. Functional Requirements

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Define functional requirements for "${platformName}" integration.

Write extremely detailed content (700+ words) including:

### 5.1 Core Requirements
| ID | Requirement | Priority | Category |
|----|-------------|----------|----------|
| FR-001 | Authenticate with ${platformName} OAuth 2.0 | P0 | Auth |
| FR-002 | Extract all standard objects | P0 | Extraction |
| FR-003 | Support incremental sync | P0 | Sync |
| FR-004 | Handle rate limits gracefully | P0 | Resilience |
| FR-005 | Support custom objects | P1 | Extraction |
| FR-006 | Detect deleted records | P1 | Sync |
| FR-007 | Auto-discover schema changes | P1 | Schema |
| FR-008 | Provide sync monitoring UI | P2 | Operations |
| FR-009 | Support multiple destinations | P2 | Output |
| FR-010 | Enable field-level selection | P3 | Config |

### 5.2 Requirements by Category

#### Authentication Requirements
| ID | Requirement | Details |
|----|-------------|---------|
| FR-AUTH-01 | OAuth 2.0 support | Web flow and JWT bearer |
| FR-AUTH-02 | Token refresh | Automatic before expiry |
| FR-AUTH-03 | Credential storage | Encrypted at rest |
| FR-AUTH-04 | Multi-tenant support | Per-customer credentials |

#### Data Extraction Requirements
| ID | Requirement | Details |
|----|-------------|---------|
| FR-EXT-01 | Standard objects | 50+ objects supported |
| FR-EXT-02 | Custom objects | Dynamic discovery |
| FR-EXT-03 | All field types | Including complex types |
| FR-EXT-04 | Relationships | Foreign key preservation |

### 5.3 Requirement Dependencies
\`\`\`mermaid
flowchart TD
    FR001[FR-001 Authentication] --> FR002[FR-002 Standard Objects]
    FR002 --> FR003[FR-003 Incremental Sync]
    FR002 --> FR005[FR-005 Custom Objects]
    FR003 --> FR006[FR-006 Delete Detection]
    FR002 --> FR007[FR-007 Schema Discovery]
    FR003 --> FR008[FR-008 Monitoring UI]
\`\`\`

### 5.4 Acceptance Criteria Matrix
| Requirement | Acceptance Criteria |
|-------------|-------------------|
| FR-001 | Auth succeeds with valid credentials, fails gracefully with invalid |
| FR-002 | All 50+ standard objects extractable with all fields |
| FR-003 | Only changed records fetched, state persisted across runs |
| FR-004 | No 429 errors, graceful backoff when approaching limits |`;
}
