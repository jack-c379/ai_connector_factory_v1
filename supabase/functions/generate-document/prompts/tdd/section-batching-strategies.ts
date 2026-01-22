// TDD - Section 7: Batching Strategies

import { GenerationContext } from '../../agents/base-agent.ts';

export function batchingStrategiesPrompt(ctx: GenerationContext): string {
  const { platformName, selectedVersion } = ctx;

  return `## 7. Batching Strategies

Based on the documentation for "${platformName}" (Version: ${selectedVersion}), document optimal batching strategies for data extraction.

### Required Output Structure:

#### 7.1 Batching Overview

| Strategy | Use Case | Batch Size | Parallelism | Memory Impact |
|----------|----------|------------|-------------|---------------|
| Size-based | Standard extraction | 10,000 records | 4 threads | Medium |
| Date-based | Large historical data | 1 day per batch | 8 threads | Low |
| Object-based | Multi-object sync | 1 object per batch | Varies | Low |
| Hybrid | Complex requirements | Dynamic | Adaptive | Varies |

#### 7.2 Size-Based Batching

**When to Use:**
- Standard incremental syncs
- Objects with consistent record sizes
- Memory-constrained environments

**Configuration:**
| Parameter | Default | Range | Description |
|-----------|---------|-------|-------------|
| batch_size | 10,000 | 1,000 - 100,000 | Records per batch |
| max_memory_mb | 512 | 128 - 2048 | Memory limit |
| commit_interval | 5,000 | 1,000 - 50,000 | Checkpoint frequency |

\`\`\`mermaid
flowchart TD
    A[Start Extraction] --> B[Initialize Batch]
    B --> C[Fetch Page]
    C --> D{Batch Full?}
    D -->|No| E[Add to Batch]
    E --> F{More Pages?}
    F -->|Yes| C
    F -->|No| G[Commit Final Batch]
    D -->|Yes| H[Commit Batch]
    H --> I[Save Checkpoint]
    I --> B
    G --> J[Complete]
\`\`\`

#### 7.3 Date-Based Batching

**When to Use:**
- Initial full sync of large datasets
- Objects with time-series data
- Parallel processing requirements

**Configuration:**
| Parameter | Default | Description |
|-----------|---------|-------------|
| date_field | created_at | Field to partition by |
| batch_interval | 1 day | Time range per batch |
| start_date | earliest | Sync start date |
| end_date | now() | Sync end date |
| parallel_batches | 8 | Concurrent date ranges |

\`\`\`mermaid
flowchart TD
    A[Start Date-Based Sync] --> B[Calculate Date Ranges]
    B --> C[Create Batch Queue]

    subgraph "Parallel Processing"
        D1[Worker 1: Jan 1-7]
        D2[Worker 2: Jan 8-14]
        D3[Worker 3: Jan 15-21]
        D4[Worker N: ...]
    end

    C --> D1
    C --> D2
    C --> D3
    C --> D4

    D1 --> E[Merge Results]
    D2 --> E
    D3 --> E
    D4 --> E

    E --> F[Commit to Destination]
    F --> G[Update State]
\`\`\`

**Java Implementation:**
\`\`\`java
import java.time.*;
import java.util.*;
import java.util.concurrent.*;

public class DateBasedBatcher {
    private final int parallelBatches;
    private final ExecutorService executor;

    public DateBasedBatcher(int parallelBatches) {
        this.parallelBatches = parallelBatches;
        this.executor = Executors.newFixedThreadPool(parallelBatches);
    }

    public List<Record> extractWithDateBatching(
            String objectName,
            LocalDate startDate,
            LocalDate endDate,
            Duration batchInterval) throws Exception {

        // Generate date ranges
        List<DateRange> ranges = generateDateRanges(startDate, endDate, batchInterval);

        // Submit parallel extraction tasks
        List<Future<List<Record>>> futures = new ArrayList<>();
        for (DateRange range : ranges) {
            futures.add(executor.submit(() ->
                extractRange(objectName, range.start, range.end)
            ));
        }

        // Collect results
        List<Record> allRecords = new ArrayList<>();
        for (Future<List<Record>> future : futures) {
            allRecords.addAll(future.get());
        }

        return allRecords;
    }

    private List<DateRange> generateDateRanges(
            LocalDate start, LocalDate end, Duration interval) {
        List<DateRange> ranges = new ArrayList<>();
        LocalDate current = start;

        while (current.isBefore(end)) {
            LocalDate rangeEnd = current.plus(interval);
            if (rangeEnd.isAfter(end)) {
                rangeEnd = end;
            }
            ranges.add(new DateRange(current, rangeEnd));
            current = rangeEnd;
        }

        return ranges;
    }
}
\`\`\`

#### 7.4 Memory-Optimized Batching

| Record Size | Recommended Batch | Memory Usage | Throughput |
|-------------|-------------------|--------------|------------|
| < 1 KB | 50,000 | ~50 MB | High |
| 1-10 KB | 10,000 | ~100 MB | Medium-High |
| 10-100 KB | 2,000 | ~200 MB | Medium |
| > 100 KB | 500 | ~50 MB | Low |

#### 7.5 Checkpoint Strategy

\`\`\`mermaid
stateDiagram-v2
    [*] --> Processing: Start Batch

    Processing --> Checkpointing: Commit Interval Reached
    Checkpointing --> Processing: Continue

    Processing --> Completed: Batch Done
    Checkpointing --> Completed: Last Commit

    Processing --> Failed: Error
    Checkpointing --> Failed: Commit Error

    Failed --> Recovering: Resume from Checkpoint
    Recovering --> Processing: Checkpoint Found
    Recovering --> [*]: No Checkpoint - Restart

    Completed --> [*]
\`\`\`

**Checkpoint Data:**
\`\`\`json
{
  "object_name": "accounts",
  "batch_id": "batch_{YYYYMMDD}_{SEQ}",
  "last_cursor": "abc123xyz",
  "records_processed": 45000,
  "last_watermark": "{WATERMARK_TIMESTAMP}",
  "checkpoint_time": "{CHECKPOINT_TIMESTAMP}",
  "status": "in_progress"
}
\`\`\`
**Note:** Replace timestamp placeholders with actual ISO 8601 timestamps during sync execution.

#### 7.6 Best Practices

1. **Start conservative** - Begin with smaller batches, increase based on monitoring
2. **Monitor memory** - Track heap usage and adjust batch size dynamically
3. **Checkpoint frequently** - Every 5,000-10,000 records for recoverability
4. **Use parallel processing** - Date-based batching enables parallelism
5. **Handle stragglers** - Set timeouts for slow batches, requeue if needed`;
}
