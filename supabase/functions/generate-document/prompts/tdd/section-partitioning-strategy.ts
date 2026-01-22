// TDD - Section 9: Partitioning Strategy
// NEW SECTION - Critical for DTS implementation (HubSpot TDD reference)

import { GenerationContext } from '../../agents/base-agent.ts';

export function partitioningStrategyPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName, selectedVersion } = ctx;

  return `## 9. Partitioning Strategy

**REFERENCE FORMAT:** This section matches Google DTS TDD partitioning strategy (HubSpot reference).

Based on the documentation for "${platformName}" (Version: ${selectedVersion}), define the partitioning strategy for ALL entities.

### CRITICAL REQUIREMENTS:

This section is essential for DTS implementation. For EACH entity, you must specify:
1. Whether it supports server-side filtering
2. Whether it can be partitioned (and by which field)
3. Whether it supports datetime partitioning for incremental sync

### CRITICAL: Verify Partitioning Support from Source

**Before claiming an object supports datetime filtering:**
1. Verify the API documentation explicitly shows filter/query parameters for that field
2. If no filter parameter is documented, mark as "No" for DateTime Partitionable
3. Do NOT assume datetime fields are filterable - many APIs have datetime fields that cannot be used in queries

**Default assumption:** If filtering capability is not explicitly documented, assume "No".

| DateTime Partitionable? | When to use |
|------------------------|-------------|
| Yes | API docs show explicit filter syntax (e.g., \`?filter[updated_at][gte]=\`) |
| No | No filter documentation, or field is read-only |
| Unknown | API docs unclear - mark and note for verification |

### REQUIRED STRUCTURE:

#### 9.1 Partitioning Strategy Overview

For efficient data ingestion and incremental synchronization, each ${platformName} entity must be analyzed for partitioning capabilities.

**Key Considerations:**
- **Server-Side Filterable:** Can the API filter results before returning data?
- **Partitionable:** Can data be split into chunks by a field (typically ID or date)?
- **DateTime Partitionable:** Does the entity have a datetime field for incremental sync?

#### 9.2 Complete Entity Partitioning Matrix

**MANDATORY:** Document partitioning strategy for ALL ${platformName} entities. Only mark "DateTime Partitionable = Yes" if the API documentation explicitly shows filter syntax for that field.

| Entity | Server-Side Filterable? | Partitionable? | DateTime Partitionable? | Partition Field | Incremental Field | Notes |
|--------|------------------------|----------------|------------------------|-----------------|-------------------|-------|
| [Entity Name] | [Yes/No - verify from docs] | [Yes/No] | [Yes/No/Unknown - verify filter syntax exists] | [field or N/A] | [field or N/A] | [Cite source if Yes] |

**Example entries (verify each from actual API docs):**
| Entity | Server-Side Filterable? | Partitionable? | DateTime Partitionable? | Partition Field | Incremental Field | Notes |
|--------|------------------------|----------------|------------------------|-----------------|-------------------|-------|
| Contacts | Yes | Yes (by Id) | **Verify** | id | updated_at | Check if filter[updated_at] is documented |
| Properties | No | No | No | N/A | N/A | Metadata, full refresh only |
| Webhooks | No | No | No | N/A | N/A | Configuration, no filtering |

**Legend:**
- **Yes (by Id):** Can partition by record ID for parallel processing
- **Yes (by timestamp):** Can partition by time ranges
- **No (Single partition):** Must fetch all data in single partition
- **CreatedAt/UpdatedAt:** Both fields available for filtering

#### 9.3 Incremental Sync Strategy by Entity

**IMPORTANT:** Only include incremental sync if the API documentation explicitly shows the filter syntax. Cite the documentation source.

| Entity | Recommended Sync Mode | Filter Field | API Filter Syntax | Notes |
|--------|----------------------|--------------|-------------------|-------|
| [Entity Name] | [Incremental/Full/Append] | [field or N/A] | [Exact syntax from docs or N/A] | [Source citation required for incremental] |

**Sync Mode Guidelines:**
- **Incremental:** Only if API docs show explicit filter syntax for datetime field
- **Full refresh:** When no filtering is supported or dataset is small (metadata tables)
- **Append-only:** For event/log tables that never update, only insert new records

#### 9.4 Partitioning Implementation

\`\`\`mermaid
flowchart TD
    A[Start Sync] --> B{Entity Type}

    B -->|Partitionable by ID| C[Split by ID ranges]
    C --> D[Parallel fetch each partition]

    B -->|Partitionable by Date| E[Split by date ranges]
    E --> F[Parallel fetch each date range]

    B -->|Single Partition| G[Fetch all records sequentially]

    D --> H[Merge results]
    F --> H
    G --> H

    H --> I{Incremental?}
    I -->|Yes| J[Apply datetime filter]
    I -->|No| K[Full refresh]

    J --> L[Store watermark]
    K --> L
    L --> M[Complete]
\`\`\`

#### 9.5 Future Incremental Support Scope

Based on ${platformName} API capabilities, document which entities MAY support incremental sync in the future:

| Entity | Current Support | Future Support | API Limitation | Notes |
|--------|----------------|----------------|----------------|-------|
| Contact Properties | Full refresh only | Potential | No modified_at field | Request to ${platformName} |
| Workflows | Full refresh only | Likely | API enhancement pending | |
| Pipelines | Full refresh only | Unlikely | Metadata table | Small dataset |
| [Add others...] | | | | |

#### 9.6 Partition Size Recommendations

| Entity | Expected Volume | Recommended Partition Size | Parallel Workers |
|--------|----------------|---------------------------|------------------|
| Contacts | 100K - 10M | 10,000 records | 4 |
| Events | 1M - 100M | 1 day per partition | 8 |
| Deals | 10K - 1M | 5,000 records | 4 |
| Email Events | 10M - 1B | 1 hour per partition | 16 |

#### 9.7 BigQuery Partitioning Mapping

| ${platformName} Entity | BigQuery Table | Partition Type | Partition Field | Cluster Fields |
|------------------------|----------------|----------------|-----------------|----------------|
| Contacts | contacts | TIME (DAY) | updated_at | lifecycle_stage, owner_id |
| Companies | companies | TIME (DAY) | updated_at | industry, country |
| Deals | deals | TIME (DAY) | close_date | pipeline_id, stage_id |
| Events | events | TIME (DAY) | timestamp | event_type, contact_id |
| [Continue...] | | | | |

#### 9.8 Data Volume Estimates

| Entity | Typical Records | Growth Rate | Storage Impact |
|--------|----------------|-------------|----------------|
| Contacts | 100K - 10M | 5% monthly | 1-100 GB |
| Events | 10M - 1B | 10% monthly | 100 GB - 10 TB |
| Deals | 10K - 500K | 3% monthly | 100 MB - 10 GB |
| Email Events | 100M - 10B | 15% monthly | 1 TB - 100 TB |

> **Sources:** Cite the actual ${platformName} API documentation and BigQuery partitioning best practices URLs`;
}
