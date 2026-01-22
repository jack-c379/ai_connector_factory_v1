// System Analysis - Section 3: API Architecture

import { GenerationContext } from '../../agents/base-agent.ts';

export function apiArchitecturePrompt(ctx: GenerationContext): string {
  const { extractedData, platformName, selectedVersion } = ctx;

  return `Document the complete API architecture for "${platformName}" (Version: ${selectedVersion}).

Technical Details:
${JSON.stringify(extractedData.technicalDetails || {}, null, 2)}

Write extremely detailed documentation (800+ words) including:

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

### 3.1 API Style & Conventions
| Attribute | Value |
|-----------|-------|
| API Style | REST / GraphQL / SOAP / gRPC |
| Base URL | (Extract actual ${platformName} API base URL from documentation) |
| Request Format | JSON |
| Response Format | JSON |
| Character Encoding | UTF-8 |
| Date Format | ISO 8601 |

**IMPORTANT:** Replace the Base URL with the actual ${platformName} API base URL from their official documentation.

### 3.2 API Request/Response Flow
\`\`\`mermaid
flowchart LR
    A[Client Request] --> B{Authentication}
    B -->|Valid| C[Rate Limiter]
    B -->|Invalid| D[401 Unauthorized]
    C -->|Within Limit| E[API Handler]
    C -->|Exceeded| F[429 Too Many Requests]
    E --> G{Process Request}
    G -->|Success| H[200 OK Response]
    G -->|Validation Error| I[400 Bad Request]
    G -->|Server Error| J[500 Internal Error]
    H --> K[Response with Data]
\`\`\`

### 3.3 Standard Request Headers
| Header | Required | Description | Example |
|--------|----------|-------------|---------|
| Authorization | Yes | Bearer token | Bearer eyJhbGc... |
| Content-Type | Yes | Request format | application/json |
| Accept | No | Response format | application/json |
| X-Request-ID | No | Correlation ID | uuid-v4 |

### 3.4 Standard Response Structure
\`\`\`json
{
  "data": {
    // Response payload
  },
  "meta": {
    "total": 1000,
    "page": 1,
    "per_page": 100
  },
  "links": {
    "next": "{PLATFORM_API_BASE_URL}/resource?page=2",
    "prev": null
  }
}
\`\`\`

### 3.5 API Versioning Strategy
| Aspect | Details |
|--------|---------|
| Versioning Method | URL path / Header / Query param |
| Current Version | ${selectedVersion} |
| Deprecation Policy | X months notice |
| Breaking Changes | Handled via new versions |

### 3.6 Environment URLs

**CRITICAL:** Extract actual ${platformName} environment URLs from their official documentation.

| Environment | URL | Purpose |
|-------------|-----|---------|
| Production | (Extract from ${platformName} docs) | Live data |
| Sandbox | (Extract from ${platformName} docs) | Testing |
| Development | (Extract from ${platformName} docs if available) | Development |

**Note:** Not all platforms provide sandbox/development environments. Document only what is actually available.

> **Sources:** Cite the actual ${platformName} API documentation URLs you referenced`;
}
