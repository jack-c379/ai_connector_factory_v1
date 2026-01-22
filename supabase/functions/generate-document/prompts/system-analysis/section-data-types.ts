// System Analysis - Section 7: Data Types

import { GenerationContext } from '../../agents/base-agent.ts';

export function dataTypesPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName, selectedVersion } = ctx;

  return `## 7. Data Types & Schema Mapping

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

Document data types and schema mapping for "${platformName}" (Version: ${selectedVersion}).

Data Formats: ${extractedData.technicalDetails?.dataFormats || 'JSON'}

Write extremely detailed documentation (700+ words) including:

### 7.1 Primitive Type Mappings
| ${platformName} Type | JSON Type | BigQuery Type | Snowflake Type | Notes |
|---------------------------|-----------|---------------|----------------|-------|
| string | string | STRING | VARCHAR | Max length varies |
| integer | number | INT64 | INTEGER | 64-bit signed |
| long | number | INT64 | BIGINT | 64-bit signed |
| decimal | number | NUMERIC | NUMBER(38,9) | Precision varies |
| boolean | boolean | BOOL | BOOLEAN | true/false |
| date | string | DATE | DATE | YYYY-MM-DD |
| datetime | string | TIMESTAMP | TIMESTAMP_NTZ | ISO 8601 |
| time | string | TIME | TIME | HH:MM:SS |
| binary | string | BYTES | BINARY | Base64 encoded |

### 7.2 Complex Type Mappings
| Source Type | Handling Strategy | Target Type |
|-------------|-------------------|-------------|
| Nested Object | Flatten or JSON | STRUCT or STRING |
| Array | JSON stringify | ARRAY or STRING |
| Reference (FK) | Preserve as ID | STRING |
| Picklist | Map to string | STRING |
| Multi-select | JSON array | STRING (JSON) |

### 7.3 Type Transformation Flow
\`\`\`mermaid
flowchart LR
    A[Source Field] --> B{Type Detection}
    B -->|Primitive| C[Direct Mapping]
    B -->|Complex| D[Transform Logic]
    B -->|Custom| E[Custom Handler]

    C --> F[Target Schema]
    D --> G[Flatten/Stringify]
    G --> F
    E --> H[User-defined Transform]
    H --> F
\`\`\`

### 7.4 Date/Time Handling
| Format | Example | Timezone Handling |
|--------|---------|-------------------|
| ISO 8601 | YYYY-MM-DDTHH:MM:SSZ | UTC |
| Unix Timestamp | Seconds since epoch | Convert to UTC |
| Date Only | YYYY-MM-DD | Assume UTC midnight |

### 7.5 Null Handling
| Scenario | Source Value | Target Value | Notes |
|----------|--------------|--------------|-------|
| Explicit null | null | NULL | Preserve null |
| Missing field | undefined | NULL | Default to null |
| Empty string | "" | "" or NULL | Configurable |
| Zero | 0 | 0 | Preserve value |

### 7.6 Schema Evolution
\`\`\`mermaid
flowchart TD
    A[Detect Schema Change] --> B{Change Type}
    B -->|New Field| C[Add Column]
    B -->|Type Change| D[Assess Compatibility]
    B -->|Field Removed| E[Mark Deprecated]

    D -->|Compatible| F[Widen Type]
    D -->|Incompatible| G[Version Column]

    C --> H[Update Metadata]
    F --> H
    G --> H
    E --> H
\`\`\`

### 7.7 Special Field Types
| Field Type | Description | Mapping Strategy |
|------------|-------------|------------------|
| Rich Text | HTML content | Strip tags or preserve |
| Formula | Calculated field | Store result value |
| Rollup | Aggregated value | Store snapshot |
| Encrypted | Sensitive data | Handle per compliance |

> **Sources:** Cite the actual ${platformName} data type documentation URLs you referenced`;
}
