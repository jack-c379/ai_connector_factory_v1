// System Analysis - Section 5: Pagination & Rate Limiting

import { GenerationContext } from '../../agents/base-agent.ts';

export function paginationPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName, selectedVersion } = ctx;

  return `## 5. Pagination & Rate Limiting

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

Document pagination strategies and rate limiting for "${platformName}" (Version: ${selectedVersion}).

Technical Details:
- Pagination: ${JSON.stringify(extractedData.technicalDetails?.pagination || {})}
- Rate Limits: ${JSON.stringify(extractedData.technicalDetails?.rateLimits || {})}

Write extremely detailed documentation (700+ words) including:

### 5.1 Pagination Types
| Endpoint Category | Pagination Type | Default Page Size | Max Page Size |
|-------------------|-----------------|-------------------|---------------|
| List endpoints | Cursor/Offset/Page | 100 | 1000 |
| Search endpoints | Cursor | 50 | 500 |
| Bulk exports | Cursor | N/A | N/A |

### 5.2 Pagination Flow Diagram
\`\`\`mermaid
flowchart TD
    A[Start Query] --> B[Request First Page]
    B --> C{Has More Data?}
    C -->|Yes| D[Extract Next Cursor]
    D --> E[Request Next Page]
    E --> C
    C -->|No| F[Complete]

    subgraph "Page Processing"
        G[Process Records]
        H[Store State]
    end

    B --> G
    E --> G
    G --> H
\`\`\`

### 5.3 Pagination Implementation Notes
> **Note:** Detailed Java implementation code for pagination is provided in the Technical Design Document (TDD) Section 3.
> This section focuses on documenting the pagination specifications and requirements.

**Key Pagination Requirements:**
- Cursor/offset parameter names and format
- Response structure for pagination metadata
- End-of-data detection method
- State management for resume capability

### 5.4 Rate Limits
| Limit Type | Value | Scope | Headers |
|------------|-------|-------|---------|
| Requests/second | 10 | Per API key | X-RateLimit-Limit |
| Requests/day | 100,000 | Per org | X-RateLimit-Remaining |
| Concurrent requests | 25 | Per API key | X-RateLimit-Reset |
| Bulk operations | 10 | Per org | N/A |

### 5.5 Rate Limit Response Headers
| Header | Description | Example |
|--------|-------------|---------|
| X-RateLimit-Limit | Max requests allowed | 100 |
| X-RateLimit-Remaining | Requests remaining | 95 |
| X-RateLimit-Reset | Reset timestamp | 1609459200 |
| Retry-After | Seconds until retry | 60 |

### 5.6 Rate Limit Handling Strategy
\`\`\`mermaid
flowchart TD
    A[API Request] --> B{Response Code}
    B -->|200 OK| C[Process Response]
    B -->|429 Rate Limited| D[Read Retry-After Header]
    D --> E[Wait for Specified Duration]
    E --> F{Retry Count < Max?}
    F -->|Yes| A
    F -->|No| G[Throw Error]

    C --> H[Update Rate Limit Counters]
    H --> I{Near Limit?}
    I -->|Yes| J[Proactive Throttle]
    I -->|No| K[Continue]
\`\`\`

### 5.7 Best Practices
- Implement exponential backoff
- Cache rate limit state
- Use bulk endpoints when available
- Monitor rate limit usage proactively

> **Sources:** Cite the actual ${platformName} pagination and rate limit documentation URLs you referenced`;
}
