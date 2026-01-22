// RUD Section 4: Rate Limit Handling
// Comprehensive rate limit handling with exponential backoff

import { GenerationContext } from '../../agents/base-agent.ts';

export function rateLimitHandlingPrompt(context: GenerationContext): string {
  const { platformName } = context;

  return `
## 4. Rate Limit Handling

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate comprehensive rate limit handling documentation for **${platformName}** connector.

Write detailed content (400+ words) with platform-specific implementation details.

### Required Content:

#### 4.1 ${platformName} Rate Limits Overview

| API Type | Rate Limit | Window | Scope |
|----------|------------|--------|-------|
| Standard API Calls | ~100 requests/second | Rolling | Per API Key |
| OAuth API Calls | ~10 requests/second | Rolling | Per Client |
| Bulk Operations | ~5 requests/second | Rolling | Per Account |
| Webhook Events | N/A | N/A | Event-driven |

#### 4.2 Rate Limit Response Format

**HTTP 429 Response:**
\`\`\`json
{
  "error": {
    "type": "rate_limit_error",
    "message": "Too many requests made to the API too quickly.",
    "code": "rate_limit",
    "doc_url": "https://docs.${platformName.toLowerCase()}.com/rate-limits"
  }
}
\`\`\`

**Response Headers:**
| Header | Description | Example |
|--------|-------------|---------|
| \`Retry-After\` | Seconds to wait before retry | \`5\` |
| \`X-RateLimit-Limit\` | Request limit per window | \`100\` |
| \`X-RateLimit-Remaining\` | Requests remaining | \`23\` |
| \`X-RateLimit-Reset\` | Unix timestamp when window resets | \`1710000000\` |

#### 4.3 Exponential Backoff Implementation

\`\`\`java
public class RateLimitHandler {
    private static final int MAX_RETRIES = 5;
    private static final long INITIAL_DELAY_MS = 1000;
    private static final long MAX_DELAY_MS = 32000;
    private static final double JITTER_FACTOR = 0.2;

    private final Random random = new Random();

    /**
     * Execute request with automatic retry on rate limit
     */
    public <T> T executeWithRetry(Supplier<HttpResponse<String>> requestSupplier,
                                  Function<String, T> responseParser) throws Exception {
        int attempt = 0;
        Exception lastException = null;

        while (attempt < MAX_RETRIES) {
            try {
                HttpResponse<String> response = requestSupplier.get();

                if (response.statusCode() == 200) {
                    return responseParser.apply(response.body());
                }

                if (response.statusCode() == 429) {
                    long retryAfter = getRetryAfterMs(response);
                    long backoffDelay = calculateBackoff(attempt, retryAfter);

                    System.out.printf("Rate limited. Waiting %dms before retry %d/%d%n",
                        backoffDelay, attempt + 1, MAX_RETRIES);

                    Thread.sleep(backoffDelay);
                    attempt++;
                    continue;
                }

                // Non-retryable error
                throw new ApiException("API error: " + response.statusCode(),
                    response.statusCode(), response.body());

            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new RuntimeException("Interrupted during backoff", e);
            } catch (Exception e) {
                lastException = e;
                if (!isRetryableException(e)) {
                    throw e;
                }
                attempt++;
            }
        }

        throw new MaxRetriesExceededException(
            "Max retries exceeded after " + MAX_RETRIES + " attempts", lastException);
    }

    /**
     * Calculate backoff delay with jitter
     */
    private long calculateBackoff(int attempt, long retryAfterMs) {
        // Use Retry-After header if available
        if (retryAfterMs > 0) {
            return retryAfterMs + addJitter(retryAfterMs);
        }

        // Exponential backoff: 1s, 2s, 4s, 8s, 16s (capped at 32s)
        long baseDelay = Math.min(
            INITIAL_DELAY_MS * (long) Math.pow(2, attempt),
            MAX_DELAY_MS
        );

        return baseDelay + addJitter(baseDelay);
    }

    /**
     * Add jitter to prevent thundering herd
     */
    private long addJitter(long delay) {
        return (long) (delay * JITTER_FACTOR * random.nextDouble());
    }

    /**
     * Extract Retry-After from response headers
     */
    private long getRetryAfterMs(HttpResponse<String> response) {
        Optional<String> retryAfter = response.headers()
            .firstValue("Retry-After");

        if (retryAfter.isPresent()) {
            try {
                return Long.parseLong(retryAfter.get()) * 1000;
            } catch (NumberFormatException e) {
                // May be a date - ignore and use default backoff
            }
        }
        return 0;
    }

    private boolean isRetryableException(Exception e) {
        return e instanceof SocketTimeoutException ||
               e instanceof ConnectException ||
               e.getMessage().contains("rate_limit");
    }
}
\`\`\`

#### 4.4 Proactive Rate Limit Management

\`\`\`java
public class RateLimitManager {
    private final AtomicInteger remainingRequests = new AtomicInteger(100);
    private final AtomicLong resetTime = new AtomicLong(0);
    private final Semaphore requestSemaphore;

    public RateLimitManager(int maxConcurrentRequests) {
        this.requestSemaphore = new Semaphore(maxConcurrentRequests);
    }

    /**
     * Acquire permission to make a request
     * Blocks if rate limit is about to be exceeded
     */
    public void acquirePermit() throws InterruptedException {
        requestSemaphore.acquire();

        // Check if we're close to the limit
        if (remainingRequests.get() <= 5) {
            long waitTime = resetTime.get() - System.currentTimeMillis();
            if (waitTime > 0) {
                System.out.printf("Approaching rate limit. Waiting %dms%n", waitTime);
                Thread.sleep(waitTime);
            }
        }
    }

    /**
     * Release permit and update rate limit info from response
     */
    public void releasePermit(HttpResponse<?> response) {
        // Update from response headers
        response.headers().firstValue("X-RateLimit-Remaining")
            .ifPresent(val -> remainingRequests.set(Integer.parseInt(val)));

        response.headers().firstValue("X-RateLimit-Reset")
            .ifPresent(val -> resetTime.set(Long.parseLong(val) * 1000));

        requestSemaphore.release();
    }

    /**
     * Get current rate limit status
     */
    public RateLimitStatus getStatus() {
        return new RateLimitStatus(
            remainingRequests.get(),
            resetTime.get() - System.currentTimeMillis()
        );
    }
}
\`\`\`

#### 4.5 Batch Request Optimization

\`\`\`java
public class BatchRequestOptimizer {
    private final RateLimitManager rateLimitManager;
    private static final int BATCH_SIZE = 10;
    private static final long BATCH_DELAY_MS = 100;

    /**
     * Execute requests in batches to avoid rate limits
     */
    public <T> List<T> executeBatched(List<String> endpoints,
                                       Function<String, T> fetcher) {
        List<T> results = new ArrayList<>();
        List<List<String>> batches = partition(endpoints, BATCH_SIZE);

        for (int i = 0; i < batches.size(); i++) {
            List<String> batch = batches.get(i);

            // Execute batch in parallel
            List<CompletableFuture<T>> futures = batch.stream()
                .map(endpoint -> CompletableFuture.supplyAsync(() -> {
                    try {
                        rateLimitManager.acquirePermit();
                        return fetcher.apply(endpoint);
                    } catch (Exception e) {
                        throw new RuntimeException(e);
                    }
                }))
                .collect(Collectors.toList());

            results.addAll(futures.stream()
                .map(CompletableFuture::join)
                .collect(Collectors.toList()));

            // Delay between batches
            if (i < batches.size() - 1) {
                Thread.sleep(BATCH_DELAY_MS);
            }

            System.out.printf("Completed batch %d/%d%n", i + 1, batches.size());
        }

        return results;
    }
}
\`\`\`

#### 4.6 Rate Limit Monitoring & Alerting

| Metric | Threshold | Alert Level |
|--------|-----------|-------------|
| Remaining requests | < 10 | Warning |
| Remaining requests | < 5 | Critical |
| 429 responses per hour | > 10 | Warning |
| 429 responses per hour | > 50 | Critical |
| Avg retry count | > 2 | Warning |

#### 4.7 Best Practices Summary

| Practice | Implementation |
|----------|----------------|
| Always honor Retry-After | Parse header, wait specified time |
| Use exponential backoff | 1s → 2s → 4s → 8s → 16s (max 32s) |
| Add jitter | ±20% randomization |
| Track rate limit headers | Update remaining/reset on each response |
| Batch requests | Group related calls, add delays |
| Circuit breaker | Stop requests after repeated failures |

> **Sources:** Cite the actual ${platformName} rate limit documentation URLs you referenced
`;
}
