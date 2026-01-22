// PRD - Section 7: API Integration

import { GenerationContext } from '../../agents/base-agent.ts';

export function apiIntegrationPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName } = ctx;

  return `## 7. API Integration

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Detail the API integration approach for "${platformName}".

Technical Details: ${JSON.stringify(extractedData.technicalDetails || {}, null, 2)}
API Objects: ${JSON.stringify(extractedData.apiObjects || [])}

Write extremely detailed content (700+ words) including:

### 7.1 API Overview
| Attribute | Value |
|-----------|-------|
| Base URL | (Extract actual ${platformName} API base URL from their documentation) |
| Authentication | OAuth 2.0 |
| Format | JSON |
| Rate Limit | 100 req/sec |

### 7.2 Integration Architecture
\`\`\`mermaid
sequenceDiagram
    participant Conn as Connector
    participant Auth as Auth Server
    participant API as ${platformName} API
    participant Dest as Data Warehouse

    Conn->>Auth: 1. Authenticate
    Auth-->>Conn: 2. Access Token

    loop For Each Object
        Conn->>API: 3. Describe Object
        API-->>Conn: 4. Schema

        loop Pagination
            Conn->>API: 5. Query Records
            API-->>Conn: 6. Data Page
            Conn->>Conn: 7. Transform
            Conn->>Dest: 8. Load
        end
    end

    Conn->>Dest: 9. Update Watermark
\`\`\`

### 7.3 Endpoint Mapping
| Operation | Endpoint | Method | Use Case |
|-----------|----------|--------|----------|
| List Objects | /objects | GET | Discovery |
| Describe Object | /objects/{name}/describe | GET | Schema |
| Query Records | /objects/{name}/query | GET | Extraction |
| Get Record | /objects/{name}/{id} | GET | Single record |
| Bulk Export | /bulk/query | POST | Large datasets |

### 7.4 Data Mapping
| Source Field | Target Column | Transform |
|--------------|---------------|-----------|
| id | id | None |
| created_at | created_at | ISO8601 to TIMESTAMP |
| name | name | None |
| amount | amount | String to DECIMAL |
| is_active | is_active | String to BOOLEAN |

### 7.5 Error Handling Matrix
| Error Code | Cause | Action |
|------------|-------|--------|
| 400 | Invalid request | Fix request |
| 401 | Auth expired | Refresh token |
| 403 | No permission | Check scopes |
| 404 | Not found | Skip record |
| 429 | Rate limited | Backoff & retry |
| 500 | Server error | Retry 3x |`;
}
