// TDD - Section 6: Error Handling & Resolution
// Enhanced with complete HTTP→DTS error code matrix (30+ codes)

import { GenerationContext } from '../../agents/base-agent.ts';

export function errorHandlingPrompt(ctx: GenerationContext): string {
  const { platformName, selectedVersion } = ctx;

  return `## 6. Error Handling & Resolution

Based on the documentation for "${platformName}" (Version: ${selectedVersion}), document comprehensive error handling with DTS error code mapping.

**IMPORTANT:** This section MUST include the complete HTTP to DTS error code mapping table. Do NOT use placeholder values. All rows should have specific resolution steps.

### CRITICAL: Retry Logic Rules

**ONLY these errors should be marked as Retryable=Yes:**
- 429 Too Many Requests (rate limiting)
- 5XX Server Errors (500, 502, 503, 504)

**These errors should NEVER be retried:**
- 4XX Client Errors (400, 401, 403, 404, 405, 408, 409, 422, 423)
- 401 should trigger re-authentication flow, not retry
- 408/409 indicate client-side issues that retrying won't fix

This is a hard requirement. Do not deviate from this rule.

### Required Output Structure:

#### 6.1 Complete HTTP Status to DTS Error Code Mapping

This is the MANDATORY mapping table used by the DTS platform. Include ALL status codes:

| HTTP Status | Status Message | Description | DTS Error Code | Retryable | Max Retries | Resolution Steps |
|-------------|----------------|-------------|----------------|-----------|-------------|------------------|
| 200 | OK | Request succeeded | N/A | N/A | N/A | Process response normally |
| 201 | Created | Resource created | N/A | N/A | N/A | Process response normally |
| 202 | Accepted | Request accepted, processing | N/A | N/A | N/A | Poll for completion status |
| 204 | No Content | Success, no body | N/A | N/A | N/A | No action needed |
| 206 | Partial Content | Paginated response | N/A | N/A | N/A | Fetch next page using cursor |
| 301 | Moved Permanently | Resource URL changed | INVALID_ARGUMENT | No | 0 | Update endpoint URL permanently |
| 302 | Found | Temporary redirect | N/A | Yes | 1 | Follow redirect automatically |
| 304 | Not Modified | Resource unchanged | N/A | N/A | N/A | Use cached version |
| 400 | Bad Request | Invalid request format | INVALID_ARGUMENT | No | 0 | 1. Check request syntax 2. Validate field types 3. Review required fields |
| 401 | Unauthorized | Authentication failed | UNAUTHENTICATED | No* | 0 | *Trigger re-auth flow, not retry. 1. Refresh token 2. Verify credentials |
| 403 | Forbidden | Permission denied | PERMISSION_DENIED | No | 0 | 1. Check API scopes 2. Verify user permissions 3. Contact admin |
| 404 | Not Found | Resource not found | NOT_FOUND | No | 0 | 1. Verify resource ID 2. Check if deleted 3. Skip and log |
| 405 | Method Not Allowed | HTTP method invalid | INVALID_ARGUMENT | No | 0 | 1. Use correct HTTP method 2. Check API documentation |
| 406 | Not Acceptable | Content type not supported | INVALID_ARGUMENT | No | 0 | 1. Check Accept header 2. Use supported content type |
| 408 | Request Timeout | Client timeout | DEADLINE_EXCEEDED | No | 0 | Client-side issue. 1. Fix request 2. Increase client timeout |
| 409 | Conflict | Resource conflict | ABORTED | No | 0 | Resolve conflict, don't retry. Check resource state |
| 410 | Gone | Resource permanently deleted | NOT_FOUND | No | 0 | 1. Remove from sync 2. Update local state |
| 413 | Payload Too Large | Request body too large | INVALID_ARGUMENT | No | 0 | 1. Reduce batch size 2. Split request |
| 415 | Unsupported Media Type | Content-Type invalid | INVALID_ARGUMENT | No | 0 | 1. Set Content-Type: application/json |
| 422 | Unprocessable Entity | Validation failed | INVALID_ARGUMENT | No | 0 | 1. Check field validation 2. Fix data format |
| 423 | Locked | Resource locked | ABORTED | No | 0 | Wait for unlock, don't auto-retry. Check lock status |
| 429 | Too Many Requests | Rate limit exceeded | RESOURCE_EXHAUSTED | Yes | 10 | 1. Read Retry-After header 2. Wait specified time 3. Implement exponential backoff |
| 500 | Internal Server Error | Server error | UNAVAILABLE | Yes | 5 | 1. Retry with exponential backoff 2. Check status page 3. Contact support |
| 501 | Not Implemented | Feature not available | UNIMPLEMENTED | No | 0 | 1. Check API version 2. Use alternative endpoint |
| 502 | Bad Gateway | Gateway error | UNAVAILABLE | Yes | 5 | 1. Retry with backoff 2. Wait and retry 3. Check status |
| 503 | Service Unavailable | Service down | UNAVAILABLE | Yes | 5 | 1. Check maintenance window 2. Wait and retry 3. Monitor status |
| 504 | Gateway Timeout | Request timeout | DEADLINE_EXCEEDED | Yes | 5 | 1. Retry with smaller batch 2. Increase timeout 3. Split request |

**DTS Error Code Definitions:**
| DTS Error Code | Description | Typical HTTP Codes |
|----------------|-------------|-------------------|
| INVALID_ARGUMENT | Client specified invalid argument | 400, 405, 406, 413, 415, 422 |
| UNAUTHENTICATED | Request not authenticated | 401 |
| PERMISSION_DENIED | Caller lacks permission | 403 |
| NOT_FOUND | Resource not found | 404, 410 |
| ABORTED | Concurrency conflict | 409, 423 |
| RESOURCE_EXHAUSTED | Quota/rate limit exceeded | 429 |
| DEADLINE_EXCEEDED | Deadline expired | 408, 504 |
| UNAVAILABLE | Service unavailable | 500, 502, 503 |
| UNIMPLEMENTED | Operation not implemented | 501 |
| INTERNAL | Internal error | varies |

> **Sources:** Cite the actual ${platformName} error code documentation and DTS error code standard references

#### 6.2 Error Response Structure

\`\`\`json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request was invalid",
    "type": "invalid_request_error",
    "param": "email",
    "details": [
      {
        "field": "email",
        "code": "invalid_format",
        "message": "Email format is invalid"
      }
    ],
    "request_id": "req_abc123xyz",
    "documentation_url": "https://docs.${platformName.toLowerCase()}.com/errors/validation"
  }
}
\`\`\`

#### 6.3 Error Recovery Flow

\`\`\`mermaid
flowchart TD
    A[Error Received] --> B{Error Category}

    B -->|Retryable| C[Retry Strategy]
    B -->|Auth Error| D[Token Refresh Flow]
    B -->|Permanent| E[Log & Skip Record]

    C --> F{Retry Count < Max?}
    F -->|Yes| G[Calculate Backoff]
    F -->|No| H[Mark as Failed]

    G --> I[Wait]
    I --> J[Retry Request]
    J --> K{Success?}
    K -->|Yes| L[Continue Processing]
    K -->|No| B

    D --> M[Refresh Token]
    M --> N{Token Valid?}
    N -->|Yes| J
    N -->|No| O[Re-authenticate]
    O --> P{Auth Success?}
    P -->|Yes| J
    P -->|No| Q[Fatal Auth Error]

    E --> R[Store Error Details]
    R --> S[Continue to Next Record]

    H --> R
    Q --> T[Abort Sync]
\`\`\`

#### 6.4 Retry Classification

| Error Type | Retryable | Strategy | Max Retries |
|------------|-----------|----------|-------------|
| Network timeout | Yes | Exponential backoff | 5 |
| 429 Rate Limited | Yes | Use Retry-After | 10 |
| 500-504 Server Error | Yes | Exponential backoff | 5 |
| 401 Unauthorized | No | Trigger re-auth flow | 0 |
| 400 Bad Request | No | Fix request | 0 |
| 404 Not Found | No | Skip record | 0 |
| 403 Forbidden | No | Check permissions | 0 |
| 408 Request Timeout | No | Fix client request | 0 |
| 409 Conflict | No | Resolve conflict | 0 |

#### 6.5 Error Handling Implementation Notes

**Note:** Full implementation uses standard DTS framework patterns. See internal documentation for framework usage.

**Key Implementation Points:**
- Use the DTS framework's built-in retry handler
- Only retry on 429 and 5XX errors
- 401 errors should trigger re-authentication flow, not retry loop
- Always respect Retry-After headers on 429 responses

**API Error Response Example:**
\`\`\`bash
# Example 429 response with retry header
HTTP/1.1 429 Too Many Requests
Retry-After: 30
Content-Type: application/json

{"error": "rate_limit_exceeded", "message": "Too many requests"}
\`\`\`

#### 6.6 Platform-Specific Error Handling

**IMPORTANT:** Focus on errors specific to ${platformName}:
- Include only error codes documented in ${platformName} API docs
- Do not include generic cloud provider errors (AWS, GCP, Azure) unless ${platformName} is that provider
- If the platform wraps another service, focus on the platform's error responses, not the underlying service

#### 6.7 Error Monitoring & Alerting

| Error Type | Alert Level | Action |
|------------|-------------|--------|
| Auth failures > 3 | Critical | Page on-call |
| Rate limit hits > 10/min | Warning | Reduce concurrency |
| 500 errors > 5% | Critical | Check source status |
| Data validation errors > 1% | Warning | Review data quality |`;
}
