// TDD - Section 3: Data Fetching Methods

import { GenerationContext } from '../../agents/base-agent.ts';

export function fetchingMethodsPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName, selectedVersion } = ctx;

  return `## 3. Data Fetching Methods

Based on the documentation for "${platformName}" (Version: ${selectedVersion}), document all available methods for fetching data.

Technical Details:
${JSON.stringify(extractedData.technicalDetails || {}, null, 2)}

### Required Output Structure:

#### 3.1 Available APIs

| API Type | Endpoint Pattern | Use Case | Max Records | Async |
|----------|------------------|----------|-------------|-------|
| REST API | GET /v1/{object} | Real-time queries | 1000/page | No |
| Bulk API | POST /v1/bulk/query | Large exports | Unlimited | Yes |
| Streaming API | WebSocket /stream | Real-time events | N/A | Yes |
| GraphQL | POST /graphql | Flexible queries | 10000 | No |

> **Sources:** Cite the actual ${platformName} API documentation URLs you referenced

#### 3.2 REST API Implementation

**Standard Query Pattern:**
\`\`\`bash
# List all records with pagination
curl -X GET "https://api.${platformName.toLowerCase()}.com/v1/accounts?limit=100&offset=0" \\
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \\
  -H "Content-Type: application/json"

# Query with filters (incremental sync from last watermark)
curl -X GET "https://api.${platformName.toLowerCase()}.com/v1/accounts?updated_at[gte]={LAST_SYNC_TIMESTAMP}" \\
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
\`\`\`

**Java Implementation:**
\`\`\`java
import java.net.http.*;
import java.net.URI;
import java.util.*;

public class RestApiClient {
    private static final String BASE_URL = "https://api.${platformName.toLowerCase()}.com/v1";
    private final HttpClient httpClient;
    private final String accessToken;

    public RestApiClient(String accessToken) {
        this.accessToken = accessToken;
        this.httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(30))
            .build();
    }

    public <T> List<T> fetchAll(String objectName, Class<T> type) throws Exception {
        List<T> allRecords = new ArrayList<>();
        String cursor = null;

        do {
            String url = buildUrl(objectName, cursor);
            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .header("Authorization", "Bearer " + accessToken)
                .header("Content-Type", "application/json")
                .GET()
                .build();

            HttpResponse<String> response = httpClient.send(request,
                HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() != 200) {
                throw new ApiException("Request failed: " + response.statusCode());
            }

            PagedResponse<T> pagedResponse = parseResponse(response.body(), type);
            allRecords.addAll(pagedResponse.getData());
            cursor = pagedResponse.getNextCursor();

        } while (cursor != null);

        return allRecords;
    }

    private String buildUrl(String objectName, String cursor) {
        StringBuilder url = new StringBuilder(BASE_URL)
            .append("/").append(objectName)
            .append("?limit=100");

        if (cursor != null) {
            url.append("&starting_after=").append(cursor);
        }

        return url.toString();
    }
}
\`\`\`

#### 3.3 Bulk API Implementation

**When to Use Bulk API:**
| Scenario | Use REST | Use Bulk |
|----------|----------|----------|
| < 1,000 records | Yes | No |
| 1,000 - 10,000 records | Yes | Preferred |
| > 10,000 records | No | Yes |
| Real-time requirements | Yes | No |
| Initial full sync | No | Yes |

**Bulk Query Flow:**
\`\`\`mermaid
sequenceDiagram
    participant Client
    participant API as ${platformName} Bulk API
    participant Storage

    Client->>API: POST /bulk/query (SOQL query)
    API-->>Client: job_id, status: "processing"

    loop Check Status
        Client->>API: GET /bulk/query/{job_id}
        API-->>Client: status: "processing" | "complete"
    end

    API-->>Client: status: "complete", result_url
    Client->>Storage: GET result_url
    Storage-->>Client: CSV/JSON data
\`\`\`

#### 3.4 REST vs CData Comparison

| Aspect | REST API (Direct) | CData Driver |
|--------|-------------------|--------------|
| Development Effort | High (custom code) | Low (pre-built) |
| Flexibility | High | Limited |
| Performance | Optimized | Overhead |
| Maintenance | Self-managed | Vendor updates |
| Error Handling | Custom | Built-in |
| Cost | Free | License required |
| Learning Curve | Steep | Gentle |

**Recommendation:** Use REST API for production. CData for rapid prototyping.

#### 3.5 Query Filters

| Filter Type | Syntax | Example |
|-------------|--------|---------|
| Equals | field=value | status=active |
| Greater than | field[gt]=value | amount[gt]=100 |
| Greater or equal | field[gte]=value | updated_at[gte]={LAST_SYNC_DATE} |
| Less than | field[lt]=value | amount[lt]=1000 |
| Contains | field[contains]=value | name[contains]=Acme |
| In list | field[in]=a,b,c | status[in]=active,pending |

#### 3.6 Best Practices

1. **Use cursor-based pagination** for consistency
2. **Request only needed fields** to reduce payload
3. **Implement exponential backoff** for rate limits
4. **Cache metadata** to reduce API calls
5. **Use bulk API** for large data volumes`;
}
