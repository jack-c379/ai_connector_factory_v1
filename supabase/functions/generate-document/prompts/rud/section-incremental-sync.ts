// RUD Section 5: Incremental Sync Implementation
// How to implement incremental data synchronization

import { GenerationContext } from '../../agents/base-agent.ts';

export function incrementalSyncPrompt(context: GenerationContext): string {
  const { platformName } = context;

  return `
## 5. Incremental Sync Implementation

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate comprehensive incremental sync documentation for **${platformName}** connector.

Write detailed content (400+ words) with platform-specific implementation details.

### Required Content:

#### 5.1 Incremental Sync Support by Object

**Objects Supporting Incremental Sync:**
| Object | Timestamp Field | Supports Updated | Supports Deleted | Notes |
|--------|-----------------|------------------|------------------|-------|
| Customers | \`created\` | No* | No | *Only detects new, not updates |
| Charges | \`created\` | No | No | Use \`updated\` event via webhooks |
| Invoices | \`created\` | No | No | Status changes via webhooks |
| Subscriptions | \`created\` | No | Via status | Check \`status=canceled\` |
| Events | \`created\` | N/A | N/A | 30-day retention limit |

**Objects Requiring Full Refresh:**
| Object | Reason | Recommended Frequency |
|--------|--------|----------------------|
| Products | No timestamp filter | Daily |
| Prices | No timestamp filter | Daily |
| Tax Rates | Small dataset | Daily |

#### 5.2 Timestamp-Based Incremental Sync

\`\`\`java
public class IncrementalSyncService {
    private final StateStore stateStore;
    private final PaginationFetcher<Object> fetcher;

    /**
     * Perform incremental sync for an object
     */
    public SyncResult syncIncremental(String objectName) throws Exception {
        // Get last sync state
        SyncState state = stateStore.getState(objectName);
        Instant lastSyncTime = state != null ?
            state.getLastSyncTime() : Instant.EPOCH;

        System.out.printf("Starting incremental sync for %s from %s%n",
            objectName, lastSyncTime);

        // Build query with timestamp filter
        String endpoint = buildIncrementalEndpoint(objectName, lastSyncTime);

        // Fetch all new/updated records
        List<Object> newRecords = fetcher.fetchAllWithCursor(endpoint);

        // Track the latest timestamp we've seen
        Instant maxTimestamp = lastSyncTime;
        for (Object record : newRecords) {
            Instant recordTime = extractTimestamp(record);
            if (recordTime.isAfter(maxTimestamp)) {
                maxTimestamp = recordTime;
            }
        }

        // Save new sync state
        stateStore.saveState(objectName, new SyncState(
            maxTimestamp,
            newRecords.size(),
            Instant.now()
        ));

        return new SyncResult(objectName, newRecords.size(), maxTimestamp);
    }

    private String buildIncrementalEndpoint(String objectName, Instant since) {
        // Convert to Unix timestamp
        long sinceEpoch = since.getEpochSecond();

        return String.format("/v1/%s?created[gt]=%d&limit=100",
            objectName, sinceEpoch);
    }

    private Instant extractTimestamp(Object record) {
        // Extract 'created' field (Unix timestamp)
        if (record instanceof Map) {
            Object created = ((Map<?, ?>) record).get("created");
            if (created instanceof Number) {
                return Instant.ofEpochSecond(((Number) created).longValue());
            }
        }
        return Instant.EPOCH;
    }
}
\`\`\`

#### 5.3 Cursor-Based Incremental Sync

For objects with cursor support:

\`\`\`java
public class CursorIncrementalSync {
    /**
     * Sync using cursor bookmark
     */
    public SyncResult syncWithCursor(String objectName) throws Exception {
        SyncState state = stateStore.getState(objectName);
        String lastCursor = state != null ? state.getLastCursor() : null;

        List<Object> allRecords = new ArrayList<>();
        String currentCursor = lastCursor;
        boolean hasMore = true;

        while (hasMore) {
            String url = buildCursorUrl(objectName, currentCursor);
            PageResponse<Object> page = fetchPage(url);

            allRecords.addAll(page.getData());
            hasMore = page.isHasMore();

            if (!page.getData().isEmpty()) {
                currentCursor = extractId(page.getData().get(page.getData().size() - 1));
            }
        }

        // Save cursor for next sync
        stateStore.saveState(objectName, new SyncState(currentCursor, allRecords.size()));

        return new SyncResult(objectName, allRecords.size());
    }

    private String buildCursorUrl(String objectName, String cursor) {
        StringBuilder url = new StringBuilder("/v1/")
            .append(objectName)
            .append("?limit=100");

        if (cursor != null) {
            url.append("&starting_after=").append(cursor);
        }

        return url.toString();
    }
}
\`\`\`

#### 5.4 Change Data Capture (CDC) via Webhooks

\`\`\`java
public class WebhookCDCHandler {
    private final Map<String, Consumer<JsonNode>> handlers = new HashMap<>();

    public WebhookCDCHandler() {
        // Register handlers for different event types
        handlers.put("customer.created", this::handleCustomerCreated);
        handlers.put("customer.updated", this::handleCustomerUpdated);
        handlers.put("customer.deleted", this::handleCustomerDeleted);
        handlers.put("invoice.created", this::handleInvoiceCreated);
        handlers.put("invoice.paid", this::handleInvoicePaid);
        // ... register more handlers
    }

    /**
     * Process incoming webhook event
     */
    public void processWebhook(String payload, String signature) throws Exception {
        // Verify webhook signature
        if (!verifySignature(payload, signature)) {
            throw new SecurityException("Invalid webhook signature");
        }

        JsonNode event = objectMapper.readTree(payload);
        String eventType = event.get("type").asText();
        JsonNode data = event.get("data").get("object");

        Consumer<JsonNode> handler = handlers.get(eventType);
        if (handler != null) {
            handler.accept(data);
            System.out.printf("Processed webhook event: %s%n", eventType);
        } else {
            System.out.printf("Unhandled event type: %s%n", eventType);
        }
    }

    private void handleCustomerUpdated(JsonNode customer) {
        String customerId = customer.get("id").asText();
        // Update customer in local database
        dataStore.upsert("customers", customerId, customer);
    }
}
\`\`\`

#### 5.5 Handling Deletions

| Strategy | Pros | Cons |
|----------|------|------|
| Soft delete flag | Preserves history | Extra storage |
| Webhook CDC | Real-time | May miss events |
| Periodic full sync | Catches all deletions | Resource intensive |
| Compare IDs | Accurate | Requires listing all |

\`\`\`java
public class DeletionHandler {
    /**
     * Detect deletions by comparing current IDs with stored IDs
     */
    public List<String> detectDeletions(String objectName) throws Exception {
        // Get all current IDs from API
        Set<String> currentIds = fetchAllIds(objectName);

        // Get all stored IDs
        Set<String> storedIds = dataStore.getAllIds(objectName);

        // Find IDs that were stored but no longer exist
        Set<String> deletedIds = new HashSet<>(storedIds);
        deletedIds.removeAll(currentIds);

        // Mark as deleted
        for (String id : deletedIds) {
            dataStore.markDeleted(objectName, id);
        }

        return new ArrayList<>(deletedIds);
    }
}
\`\`\`

#### 5.6 Sync State Management

\`\`\`java
public class SyncStateStore {
    private final Connection connection;

    public SyncState getState(String objectName) throws SQLException {
        String sql = "SELECT * FROM sync_state WHERE object_name = ?";
        // Execute and return state
    }

    public void saveState(String objectName, SyncState state) throws SQLException {
        String sql = """
            INSERT INTO sync_state (object_name, last_sync_time, last_cursor, records_synced)
            VALUES (?, ?, ?, ?)
            ON CONFLICT (object_name) DO UPDATE SET
                last_sync_time = EXCLUDED.last_sync_time,
                last_cursor = EXCLUDED.last_cursor,
                records_synced = EXCLUDED.records_synced,
                updated_at = NOW()
            """;
        // Execute update
    }
}
\`\`\`

#### 5.7 Incremental Sync Best Practices

| Practice | Recommendation |
|----------|----------------|
| Timestamp precision | Store as Unix epoch (seconds) |
| Buffer for clock skew | Subtract 5 minutes from last sync |
| Handle gaps | Use overlapping windows |
| Idempotency | Upsert based on record ID |
| State persistence | Use durable storage with transactions |

**IMPORTANT:** Note that ${platformName} may only support \`created\` timestamp filtering - updates to existing records may require webhooks or periodic full refresh.

> **Sources:** Cite the actual ${platformName} API documentation URLs you referenced for sync capabilities
`;
}
