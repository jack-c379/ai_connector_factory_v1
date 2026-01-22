// PRD - Section 2: Problem Statement

import { GenerationContext } from '../../agents/base-agent.ts';

export function problemStatementPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName } = ctx;

  return `## 2. Problem Statement

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Define the problem statement for "${platformName}" integration.

Use Cases: ${JSON.stringify(extractedData.useCases || [])}

Write extremely detailed content (600+ words) including:

### 2.1 Current State Analysis
\`\`\`mermaid
flowchart LR
    A[${platformName}] -->|Manual Export| B[CSV Files]
    B -->|Manual Upload| C[Spreadsheets]
    C -->|Manual Analysis| D[Reports]

    style A fill:#f5f5f5,stroke:#000
    style D fill:#f5f5f5,stroke:#000
\`\`\`

**Pain Points:**
| Pain Point | Impact | Frequency |
|------------|--------|-----------|
| Manual data extraction | High | Daily |
| Data staleness | High | Ongoing |
| Inconsistent formatting | Medium | Weekly |
| No automation | High | Ongoing |

### 2.2 Desired Future State
\`\`\`mermaid
flowchart LR
    A[${platformName}] -->|Automated Connector| B[Data Pipeline]
    B -->|Transform| C[Data Warehouse]
    C -->|Real-time| D[Analytics/BI]

    style A fill:#f5f5f5,stroke:#000
    style D fill:#f5f5f5,stroke:#000
\`\`\`

**Target Benefits:**
| Benefit | Description | Value |
|---------|-------------|-------|
| Automation | Eliminate manual work | 20+ hours/week saved |
| Freshness | Near real-time data | <15 min latency |
| Reliability | Automated monitoring | 99.5%+ uptime |
| Scalability | Handle growing data | 10x capacity |

### 2.3 Gap Analysis
| Capability | Current | Target | Gap |
|------------|---------|--------|-----|
| Data freshness | 24 hours | 15 minutes | High |
| Automation level | 0% | 100% | Critical |
| Object coverage | 5 | 50+ | High |
| Error handling | Manual | Automated | Medium |

### 2.4 Business Impact
- Revenue impact of delayed insights
- Operational cost of manual processes
- Risk of data inconsistencies`;
}
