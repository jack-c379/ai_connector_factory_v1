// RUD Section 6: Error Handling & Retry Strategies
// Complete error handling with DTS error code mapping

import { GenerationContext } from '../../agents/base-agent.ts';

export function errorRetryStrategiesPrompt(context: GenerationContext): string {
  const { platformName } = context;

  return `
## 6. Error Handling & Retry Strategies

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate comprehensive error handling documentation for **${platformName}** connector.

Write clear, concise content with platform-specific error codes and handling strategies.

### CRITICAL: Retry Logic Rules

**ONLY these errors should be marked as Retryable=Yes:**
- 429 Too Many Requests (rate limiting)
- 5XX Server Errors (500, 502, 503, 504)

**These errors should NEVER be retried:**
- 4XX Client Errors (400, 401, 403, 404, 405, 408, 409, 422, 423)
- 401 should trigger re-authentication flow, not retry
- 408/409 indicate client-side issues that retrying won't fix

This is a hard requirement. Do not deviate from this rule.

### Required Content:

#### 6.1 HTTP Status Code to DTS Error Code Mapping

| HTTP Code | Status Message | Description | DTS Error Code | Retryable | Resolution Steps |
|-----------|----------------|-------------|----------------|-----------|------------------|
| 200 | OK | Request succeeded | N/A (success) | N/A | No action required |
| 400 | Bad Request | Invalid parameters | INVALID_ARGUMENT | No | Verify parameters, check API docs |
| 401 | Unauthorized | Invalid/expired API key | UNAUTHENTICATED | No* | *Trigger re-auth flow. Refresh token or regenerate API key |
| 402 | Request Failed | Parameters valid but request failed | INVALID_ARGUMENT | No | Review request context, contact support |
| 403 | Forbidden | Insufficient permissions | PERMISSION_DENIED | No | Check API key permissions/scopes |
| 404 | Not Found | Resource doesn't exist | NOT_FOUND | No | Verify resource ID exists |
| 409 | Conflict | Duplicate/conflicting request | FAILED_PRECONDITION | No | Resolve conflict, use unique idempotency key |
| 429 | Too Many Requests | Rate limit exceeded | RESOURCE_EXHAUSTED | Yes | Implement exponential backoff |
| 500 | Internal Server Error | Server-side error | UNKNOWN | Yes | Retry with backoff |
| 502 | Bad Gateway | Upstream server unavailable | UNKNOWN | Yes | Retry after delay |
| 503 | Service Unavailable | Temporary maintenance | UNAVAILABLE | Yes | Check status page, retry later |
| 504 | Gateway Timeout | Server timeout | UNAVAILABLE | Yes | Retry with increased timeout |

#### 6.2 Error Response Structure

\`\`\`json
{
  "error": {
    "type": "invalid_request_error",
    "code": "resource_missing",
    "message": "No such customer: 'cus_invalid'",
    "param": "customer",
    "doc_url": "https://docs.${platformName.toLowerCase()}.com/error-codes#resource_missing"
  }
}
\`\`\`

#### 6.3 Error Handling Implementation Notes

**Note:** Full implementation uses standard DTS framework patterns. See internal documentation for framework usage.

**Key Implementation Points:**
- Only retry on 429 and 5XX errors
- 401 errors should trigger re-authentication flow, not retry loop
- Always respect Retry-After headers on 429 responses
- Log all errors with appropriate severity levels

#### 6.4 Retry Strategy Implementation

| Failure Type | Example Codes | Retry? | Strategy |
|--------------|---------------|--------|----------|
| Network Issues | Timeout, IOException | Yes | Immediate retry, then backoff |
| Rate Limits | 429 | Yes | Honor Retry-After header |
| Server Errors | 500, 502, 503, 504 | Yes | Exponential backoff |
| Auth Errors | 401 | No | Trigger re-auth flow, not retry |
| Invalid Request | 400, 404 | No | Fail immediately |
| Permission | 403 | No | Fail, alert user |
| Conflict | 409 | No | Resolve conflict, use idempotency key |
| Client Timeout | 408 | No | Fix client-side request |

**Retry Strategy:**
- Use exponential backoff with jitter
- Respect Retry-After headers when present
- Maximum 5 retries for server errors
- Maximum 10 retries for rate limits (429)

#### 6.5 Circuit Breaker Pattern

**Note:** Use the DTS framework's built-in circuit breaker. Key settings:
- Failure threshold: 5 consecutive failures
- Reset timeout: 60 seconds
- Half-open state allows one test request

#### 6.6 Error Logging & Monitoring

| Log Level | When to Use | Example |
|-----------|-------------|---------|
| ERROR | Non-retryable failures | Invalid API key, permission denied |
| WARN | Retryable failures | Rate limit hit, temporary unavailable |
| INFO | Retry attempts | "Retrying in 5s (attempt 2/5)" |
| DEBUG | Response details | Full error response body |

**Logging Guidelines:**
- Retryable errors (429, 5XX): Log at WARN level
- Non-retryable errors (4XX): Log at ERROR level
- Include: status code, error code, message, documentation URL

#### 6.7 User-Facing Error Messages

| Internal Error | User-Facing Message |
|----------------|---------------------|
| UNAUTHENTICATED | "Authentication failed. Please verify your API credentials in the connector settings." |
| PERMISSION_DENIED | "Access denied. Your API key may lack required permissions for this operation." |
| NOT_FOUND | "The requested resource was not found. Please verify the configuration." |
| RESOURCE_EXHAUSTED | "Request limit exceeded. The sync will automatically resume shortly." |
| UNAVAILABLE | "${platformName} is temporarily unavailable. Sync will retry automatically." |

> **Sources:** Cite the actual ${platformName} error codes documentation URLs you referenced
`;
}
