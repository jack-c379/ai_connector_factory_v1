// TDD - Section 5: Rate Limits & Pagination
// Enhanced to match Google DTS TDD quality (Klaviyo/HubSpot reference)

import { GenerationContext } from '../../agents/base-agent.ts';

export function rateLimitsPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName, selectedVersion } = ctx;

  return `## 5. Rate Limits & Pagination

**REFERENCE FORMAT:** Match Google DTS TDD rate limits section (Klaviyo/HubSpot style).

Based on the documentation for "${platformName}" (Version: ${selectedVersion}), document ACTUAL rate limits and pagination.

Rate Limits: ${JSON.stringify(extractedData.technicalDetails?.rateLimits || {})}
Pagination: ${JSON.stringify(extractedData.technicalDetails?.pagination || {})}

### CRITICAL REQUIREMENTS:

1. **Use ACTUAL rate limit values** from ${platformName} documentation - NOT generic placeholders
2. **Document per-endpoint/per-object limits** if they differ
3. **Include actual HTTP header names** used by ${platformName}
4. **Show exact pagination parameter names** from API docs

### Rate Limits - SOURCE REQUIRED

**For each rate limit value, you MUST:**
1. Quote the exact value from documentation
2. Provide the documentation URL/section where it was found
3. If rate limits aren't documented, write: "Rate limits not publicly documented"

**DO NOT:**
- Invent rate limit numbers (e.g., "100 requests/minute")
- Use generic placeholders as if they're real values
- Assume standard limits without source

### REQUIRED STRUCTURE:

#### 5.1 Rate Limit Overview

**IMPORTANT:** ${platformName} rate limits may vary by object/endpoint. Document ACTUAL values:

| Object/Endpoint | Burst Limit | Sustained Limit | Notes |
|-----------------|-------------|-----------------|-------|
| [ACTUAL_ENDPOINT_1] | [X/s] | [Y/min] | [Actual notes from docs] |
| [ACTUAL_ENDPOINT_2] | [X/s] | [Y/min] | [Notes] |

**Example format from Klaviyo TDD:**
| API | Burst | Sustained |
|-----|-------|-----------|
| Profiles | 75/s | 700/min |
| Events | 350/s | 3500/min |
| Campaigns | 10/s | 150/min |

**Note:** Rate limits are often different for each object/endpoint in ${platformName}.

> **Reference:** Insert the actual ${platformName} rate limiting documentation URL here

#### 5.2 Rate Limit HTTP Headers

Document the ACTUAL headers ${platformName} uses:

| Header | Description | Example Value |
|--------|-------------|---------------|
| [ACTUAL_HEADER_1] | [Description] | [Example] |
| X-RateLimit-Limit | Maximum requests in window | 100 |
| X-RateLimit-Remaining | Remaining requests | 75 |
| X-RateLimit-Reset | Unix timestamp for reset | 1640000000 |
| Retry-After | Seconds until retry allowed | 30 |

#### 5.3 Pagination Configuration

**${platformName} Pagination Details:**
| Parameter | Value | Notes |
|-----------|-------|-------|
| Max records per call | [ACTUAL_VALUE - e.g., 100] | From ${platformName} docs |
| Default page size | [ACTUAL_VALUE - e.g., 20] | If not specified |
| Pagination type | [Cursor/Offset/Page] | Cursor-based recommended |
| Cursor parameter name | [ACTUAL_PARAM - e.g., "page[cursor]" or "starting_after"] | |
| Page size parameter | [ACTUAL_PARAM - e.g., "page[size]" or "limit"] | |

**Pagination Implementation:**

For cursor-based pagination (recommended):
\`\`\`bash
# First request
GET https://api.${platformName.toLowerCase()}.com/v1/[resource]?page[size]=100

# Response includes next cursor
{
  "data": [...],
  "links": {
    "next": "https://api.${platformName.toLowerCase()}.com/v1/[resource]?page[cursor]=abc123&page[size]=100"
  }
}

# Subsequent requests use the cursor
GET https://api.${platformName.toLowerCase()}.com/v1/[resource]?page[cursor]=abc123&page[size]=100
\`\`\`

#### 5.4 Data Retrieval Strategy

##### Incremental Sync Support

| Object | Incremental Supported | Filter Field | Filter Syntax |
|--------|----------------------|--------------|---------------|
| Profiles | Yes | updated | filter=greater-or-equal(updated,"YYYY-MM-DDTHH:MM:SSZ") |
| Events | Yes | timestamp | filter=greater-or-equal(timestamp,"YYYY-MM-DDTHH:MM:SSZ") |
| Campaigns | Yes | updated | filter=greater-or-equal(updated,"YYYY-MM-DDTHH:MM:SSZ") |
| [Object without filter] | No | N/A | Full refresh required |

##### Data Retrieval Flow
\`\`\`mermaid
flowchart TD
    A[Start Sync] --> B{Incremental or Full?}
    B -->|Full| C[GET /resource?page[size]=100]
    B -->|Incremental| D[GET /resource?filter=greater-or-equal&page[size]=100]

    C --> E{Has more pages?}
    D --> E

    E -->|Yes - has cursor| F[GET /resource?page[cursor]=xyz]
    F --> E

    E -->|No - cursor null| G[Sync Complete]

    subgraph "Rate Limit Handling"
        H[429 Response] --> I[Read Retry-After]
        I --> J[Wait specified time]
        J --> K[Retry request]
    end
\`\`\`

#### 5.5 Rate Limit Handling

**Note:** Use DTS framework's built-in rate limit handler.

**Retry Strategy with Exponential Backoff:**

| Attempt | Wait Time | Cumulative Wait |
|---------|-----------|-----------------|
| 1 | 1 second | 1 second |
| 2 | 2 seconds | 3 seconds |
| 3 | 4 seconds | 7 seconds |
| 4 | 8 seconds | 15 seconds |
| 5 | 16 seconds | 31 seconds |
| 6+ | Fail | N/A |

**Key Implementation Points:**
- Always check and respect Retry-After header on 429 responses
- Maximum 10 retries for rate limits
- Use exponential backoff with jitter if no Retry-After header

#### 5.6 Pagination Implementation

**Note:** Use DTS framework's built-in pagination handlers.

**Pagination Request Example:**
\`\`\`bash
# First request
curl -X GET "https://api.${platformName.toLowerCase()}.com/v1/resource?page[size]=100" \\
  -H "Authorization: Bearer YOUR_TOKEN"

# Response with pagination cursor
{
  "data": [...],
  "links": {
    "next": "https://api.${platformName.toLowerCase()}.com/v1/resource?page[cursor]=abc123"
  }
}

# Next page request
curl -X GET "https://api.${platformName.toLowerCase()}.com/v1/resource?page[cursor]=abc123&page[size]=100" \\
  -H "Authorization: Bearer YOUR_TOKEN"
\`\`\`

**Key Implementation Points:**
- Use maximum page size documented by ${platformName}
- Continue fetching until "links.next" is null or absent
- Store cursor for resumable sync

#### 5.7 Best Practices for ${platformName}

| Practice | Implementation | Rationale |
|----------|----------------|-----------|
| Use max page size | page[size]=100 | Minimize API calls |
| Implement cursor pagination | Store cursor between syncs | Consistency guarantee |
| Proactive rate monitoring | Track requests per second | Stay below limits |
| Respect Retry-After | Always honor the header | Avoid further throttling |
| Use incremental sync | Filter by updated field | Reduce data volume |
| Checkpoint frequently | Save cursor every N records | Enable resume on failure |

> **Sources:** Cite the actual ${platformName} rate limiting and pagination documentation URLs you referenced`;
}
