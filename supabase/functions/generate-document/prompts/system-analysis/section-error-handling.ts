// System Analysis - Section 6: Error Handling

import { GenerationContext } from '../../agents/base-agent.ts';

export function errorHandlingPrompt(ctx: GenerationContext): string {
  const { platformName, selectedVersion } = ctx;

  return `## 6. Error Handling

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

Document comprehensive error handling for "${platformName}" (Version: ${selectedVersion}).

Write extremely detailed documentation (700+ words) including:

### 6.1 HTTP Status Code Reference
| Code | Meaning | Retryable | Action Required |
|------|---------|-----------|-----------------|
| 200 | Success | N/A | Process response |
| 201 | Created | N/A | Process response |
| 204 | No Content | N/A | No action needed |
| 400 | Bad Request | No | Fix request format |
| 401 | Unauthorized | Yes* | Re-authenticate |
| 403 | Forbidden | No | Check permissions |
| 404 | Not Found | No | Verify resource exists |
| 409 | Conflict | No | Resolve conflict |
| 422 | Unprocessable | No | Fix validation errors |
| 429 | Rate Limited | Yes | Wait and retry |
| 500 | Server Error | Yes | Retry with backoff |
| 502 | Bad Gateway | Yes | Retry with backoff |
| 503 | Service Unavailable | Yes | Retry with backoff |
| 504 | Gateway Timeout | Yes | Retry with backoff |

### 6.2 Error Response Format
\`\`\`json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request parameters",
    "details": [
      {
        "field": "email",
        "message": "Invalid email format"
      }
    ],
    "request_id": "req_abc123",
    "documentation_url": "https://docs.example.com/errors/VALIDATION_ERROR"
  }
}
\`\`\`

### 6.3 Error Recovery Flow
\`\`\`mermaid
flowchart TD
    A[Error Received] --> B{Error Type}
    B -->|Transient| C[Retry Strategy]
    B -->|Permanent| D[Log & Alert]
    B -->|Auth| E[Token Refresh]

    C --> F{Retry Count}
    F -->|< Max| G[Exponential Backoff]
    F -->|>= Max| D
    G --> H[Retry Request]
    H --> I{Success?}
    I -->|Yes| J[Continue Processing]
    I -->|No| B

    E --> K[Get New Token]
    K --> L{Token Valid?}
    L -->|Yes| H
    L -->|No| M[Re-authenticate]
    M --> D
\`\`\`

### 6.4 Retry Strategy Specification
> **Note:** Detailed Java implementation code for retry logic is provided in the Technical Design Document (TDD) Section 6.
> This section focuses on documenting the error handling specifications and requirements.

**Retry Strategy Requirements:**
- Exponential backoff with jitter (recommended: base 1000ms, multiplier 2x)
- Maximum retry attempts: 3-5 for transient errors
- Retryable vs non-retryable error classification
- Circuit breaker considerations for repeated failures

### 6.5 Common Error Scenarios
| Scenario | Error Code | Cause | Resolution |
|----------|------------|-------|------------|
| Invalid token | 401 | Token expired | Refresh token |
| Missing field | 400 | Required field omitted | Add required field |
| Record locked | 409 | Concurrent update | Retry after delay |
| Quota exceeded | 429 | Rate limit hit | Implement backoff |

### 6.6 Error Logging Best Practices
- Log all errors with request context
- Include correlation IDs for tracing
- Mask sensitive data in logs
- Set up alerting for critical errors

> **Sources:** Cite the actual ${platformName} error codes documentation URLs you referenced`;
}
