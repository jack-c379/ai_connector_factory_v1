// RUD Section 3: Pagination Implementation
// Complete pagination strategies with code examples

import { GenerationContext } from '../../agents/base-agent.ts';

export function paginationImplementationPrompt(context: GenerationContext): string {
  const { platformName, extractedData } = context;
  const rateLimits = extractedData.technicalDetails?.rateLimits || {};

  return `
## 3. Pagination Implementation

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate comprehensive pagination implementation documentation for **${platformName}** connector.

Write detailed content (400+ words) with platform-specific implementation details.

### Platform Context:
- Platform: ${platformName}
- Rate Limits: ${JSON.stringify(rateLimits)}

### Required Content:

#### 3.1 Pagination Types Supported

| Pagination Type | Parameters | Best For | ${platformName} Support |
|-----------------|------------|----------|------------------------|
| Cursor-based | \`starting_after\`, \`has_more\` | Large datasets, real-time consistency | [Yes/No/Partial] |
| Offset-based | \`offset\`, \`limit\` | Random access, known total | [Yes/No/Partial] |
| Page-based | \`page\`, \`per_page\` | UI-friendly navigation | [Yes/No/Partial] |
| Keyset | \`since_id\`, \`max_id\` | Time-series data | [Yes/No/Partial] |

#### 3.2 Cursor-Based Pagination Implementation

**API Response Structure:**
\`\`\`json
{
  "object": "list",
  "data": [...],
  "has_more": true,
  "url": "/v1/customers"
}
\`\`\`

**Complete Java Implementation:**
\`\`\`java
public class CursorPaginationFetcher<T> {
    private final HttpClient httpClient;
    private final String baseUrl;
    private final String apiKey;
    private final ObjectMapper objectMapper;
    private final Class<T> responseType;

    private static final int DEFAULT_PAGE_SIZE = 100;
    private static final int MAX_PAGE_SIZE = 100;

    /**
     * Fetch all records using cursor-based pagination
     * @param endpoint The API endpoint (e.g., "/v1/customers")
     * @return Iterator that handles pagination transparently
     */
    public Iterator<T> fetchAll(String endpoint) {
        return new CursorIterator<>(endpoint);
    }

    /**
     * Fetch records with streaming for memory efficiency
     */
    public Stream<T> streamAll(String endpoint) {
        return StreamSupport.stream(
            Spliterators.spliteratorUnknownSize(fetchAll(endpoint), Spliterator.ORDERED),
            false
        );
    }

    private class CursorIterator<T> implements Iterator<T> {
        private final String endpoint;
        private Queue<T> buffer = new LinkedList<>();
        private String cursor = null;
        private boolean hasMore = true;

        public CursorIterator(String endpoint) {
            this.endpoint = endpoint;
        }

        @Override
        public boolean hasNext() {
            if (!buffer.isEmpty()) return true;
            if (!hasMore) return false;

            try {
                fetchNextPage();
                return !buffer.isEmpty();
            } catch (Exception e) {
                throw new RuntimeException("Failed to fetch next page", e);
            }
        }

        @Override
        public T next() {
            if (!hasNext()) throw new NoSuchElementException();
            return buffer.poll();
        }

        private void fetchNextPage() throws Exception {
            StringBuilder urlBuilder = new StringBuilder(baseUrl)
                .append(endpoint)
                .append("?limit=").append(DEFAULT_PAGE_SIZE);

            if (cursor != null) {
                urlBuilder.append("&starting_after=").append(cursor);
            }

            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(urlBuilder.toString()))
                .header("Authorization", "Bearer " + apiKey)
                .header("Content-Type", "application/json")
                .GET()
                .build();

            HttpResponse<String> response = httpClient.send(request,
                HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() != 200) {
                handleErrorResponse(response);
            }

            PageResponse<T> page = objectMapper.readValue(
                response.body(),
                objectMapper.getTypeFactory().constructParametricType(
                    PageResponse.class, responseType
                )
            );

            buffer.addAll(page.getData());
            hasMore = page.isHasMore();

            if (!page.getData().isEmpty()) {
                cursor = getRecordId(page.getData().get(page.getData().size() - 1));
            }

            // Log progress
            System.out.printf("Fetched page: %d records, hasMore: %b%n",
                page.getData().size(), hasMore);
        }
    }
}
\`\`\`

#### 3.3 Offset-Based Pagination Implementation

\`\`\`java
public class OffsetPaginationFetcher<T> {
    private static final int DEFAULT_LIMIT = 100;

    /**
     * Fetch with offset pagination
     * Note: Can have consistency issues with concurrent modifications
     */
    public List<T> fetchAllWithOffset(String endpoint) throws Exception {
        List<T> allRecords = new ArrayList<>();
        int offset = 0;
        boolean hasMore = true;

        while (hasMore) {
            String url = String.format("%s%s?offset=%d&limit=%d",
                baseUrl, endpoint, offset, DEFAULT_LIMIT);

            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .header("Authorization", "Bearer " + apiKey)
                .GET()
                .build();

            HttpResponse<String> response = httpClient.send(request,
                HttpResponse.BodyHandlers.ofString());

            PageResponse<T> page = parseResponse(response.body());
            allRecords.addAll(page.getData());

            // Check if we've reached the end
            if (page.getData().size() < DEFAULT_LIMIT ||
                (page.getTotal() != null && allRecords.size() >= page.getTotal())) {
                hasMore = false;
            } else {
                offset += DEFAULT_LIMIT;
            }
        }

        return allRecords;
    }
}
\`\`\`

#### 3.4 Date-Based Partitioned Pagination

For high-volume data, partition by date ranges for parallel fetching:

\`\`\`java
public class PartitionedFetcher<T> {
    private final ExecutorService executor = Executors.newFixedThreadPool(4);

    /**
     * Fetch data in parallel using date partitions
     * @param endpoint API endpoint
     * @param startDate Start of date range
     * @param endDate End of date range
     * @param windowDays Size of each partition in days
     */
    public List<T> fetchWithDatePartitions(
            String endpoint,
            LocalDate startDate,
            LocalDate endDate,
            int windowDays) throws Exception {

        List<DateRange> partitions = createDatePartitions(startDate, endDate, windowDays);

        List<CompletableFuture<List<T>>> futures = partitions.stream()
            .map(range -> CompletableFuture.supplyAsync(
                () -> fetchPartition(endpoint, range), executor))
            .collect(Collectors.toList());

        return futures.stream()
            .map(CompletableFuture::join)
            .flatMap(List::stream)
            .collect(Collectors.toList());
    }

    private List<T> fetchPartition(String endpoint, DateRange range) {
        // Use cursor pagination within each partition
        String url = String.format("%s%s?created[gte]=%d&created[lte]=%d&limit=100",
            baseUrl, endpoint,
            range.getStartEpoch(),
            range.getEndEpoch());

        // Fetch all pages within this partition
        return fetchAllWithCursor(url);
    }

    private List<DateRange> createDatePartitions(
            LocalDate start, LocalDate end, int windowDays) {
        List<DateRange> partitions = new ArrayList<>();
        LocalDate current = start;

        while (current.isBefore(end)) {
            LocalDate windowEnd = current.plusDays(windowDays);
            if (windowEnd.isAfter(end)) windowEnd = end;

            partitions.add(new DateRange(current, windowEnd));
            current = windowEnd.plusDays(1);
        }

        return partitions;
    }
}
\`\`\`

#### 3.5 Pagination Performance Metrics

| Metric | Formula | Target |
|--------|---------|--------|
| Pages per Request | 1 | Always 1 |
| Records per Page | \`min(limit, max_page_size)\` | 100 |
| Total API Calls | \`ceil(total_records / page_size)\` | Minimize |
| Latency per Page | \`response_time + processing_time\` | < 2s |

**Performance Logging:**
\`\`\`java
public class PaginationMetrics {
    private int totalPages = 0;
    private int totalRecords = 0;
    private long totalTimeMs = 0;

    public void recordPage(int recordCount, long durationMs) {
        totalPages++;
        totalRecords += recordCount;
        totalTimeMs += durationMs;
    }

    public void logSummary() {
        System.out.printf(
            "Pagination complete: %d pages, %d records, %.2fs avg/page%n",
            totalPages, totalRecords,
            totalPages > 0 ? (totalTimeMs / totalPages / 1000.0) : 0
        );
    }
}
\`\`\`

#### 3.6 Edge Cases & Best Practices

| Scenario | Handling |
|----------|----------|
| Empty first page | Return empty list, don't retry |
| Cursor becomes invalid | Start fresh from beginning |
| Duplicate records | Dedupe by record ID |
| Records deleted during fetch | Accept some inconsistency or use date partitioning |
| Rate limit during pagination | Implement backoff, resume from last cursor |

**CRITICAL:** All pagination code must handle rate limits gracefully and support resumption from the last successful page.

> **Sources:** Cite the actual ${platformName} API pagination documentation URLs you referenced
`;
}
