// TDD - Section 4: Data Type Mapping

import { GenerationContext } from '../../agents/base-agent.ts';

export function dataTypeMappingPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName, selectedVersion } = ctx;

  return `## 4. Data Type Mappings

Based on the documentation for "${platformName}" (Version: ${selectedVersion}), document complete data type mappings for BigQuery and Snowflake destinations.

Data Formats: ${extractedData.technicalDetails?.dataFormats || 'JSON'}

### Required Output Structure:

#### 4.1 Complete Type Mapping Table

| ${platformName} Type | JSON Type | BigQuery Type | Snowflake Type | Notes |
|----------------------|-----------|---------------|----------------|-------|
| string | string | STRING | VARCHAR(16777216) | Variable length |
| id | string | STRING | VARCHAR(255) | Fixed format: 18 chars |
| integer | number | INT64 | INTEGER | 64-bit signed |
| long | number | INT64 | BIGINT | 64-bit signed |
| double | number | FLOAT64 | FLOAT | Double precision |
| decimal | number | NUMERIC(38,9) | NUMBER(38,9) | For currency |
| currency | number | NUMERIC(38,2) | NUMBER(38,2) | 2 decimal places |
| boolean | boolean | BOOL | BOOLEAN | true/false |
| date | string | DATE | DATE | YYYY-MM-DD |
| datetime | string | TIMESTAMP | TIMESTAMP_NTZ | ISO 8601 |
| time | string | TIME | TIME | HH:MM:SS.sss |
| percent | number | FLOAT64 | FLOAT | Store as decimal |
| phone | string | STRING | VARCHAR(40) | Include formatting |
| email | string | STRING | VARCHAR(255) | Standard email |
| url | string | STRING | VARCHAR(4096) | Full URL |
| textarea | string | STRING | VARCHAR(131072) | Long text |
| picklist | string | STRING | VARCHAR(255) | Single value |
| multipicklist | string | STRING | VARCHAR(4096) | JSON array string |
| reference | string | STRING | VARCHAR(18) | Foreign key ID |
| base64 | string | BYTES | BINARY | Decoded binary |
| address | object | STRUCT | OBJECT | Nested fields |
| location | object | GEOGRAPHY | GEOGRAPHY | Lat/long |

> **Sources:** Cite the actual ${platformName} data type documentation and BigQuery type reference URLs

#### 4.2 Complex Type Handling

| Source Type | Strategy | Target Type | Example |
|-------------|----------|-------------|---------|
| Nested Object | Flatten | Multiple columns | address.city → address_city |
| Nested Object | JSON | STRING (JSON) | {"city": "NYC"} |
| Nested Object | STRUCT | STRUCT/OBJECT | Native nested type |
| Array of Primitives | JSON stringify | STRING | ["a", "b", "c"] |
| Array of Objects | JSON stringify | STRING | [{...}, {...}] |
| Reference (FK) | Keep as ID | STRING | "0012E00001ABC123" |
| Compound Field | Flatten | Multiple columns | name.first, name.last |

**Recommended Strategy:** Flatten for analytics, STRUCT/OBJECT for preserving structure.

#### 4.3 Type Transformation Flow

\`\`\`mermaid
flowchart TD
    A[Source Field] --> B{Type Detection}

    B -->|Primitive| C{Null Check}
    C -->|Not Null| D[Direct Mapping]
    C -->|Null| E[NULL Value]

    B -->|Complex| F{Flatten?}
    F -->|Yes| G[Create Flattened Columns]
    F -->|No| H[JSON Stringify]

    B -->|Custom| I{Has Transformer?}
    I -->|Yes| J[Apply Custom Transform]
    I -->|No| K[Default String]

    D --> L[Target Column]
    E --> L
    G --> L
    H --> L
    J --> L
    K --> L
\`\`\`

#### 4.4 Date/Time Handling

| Source Format | Example | Target Format | Timezone |
|---------------|---------|---------------|----------|
| ISO 8601 | YYYY-MM-DDTHH:mm:ssZ | TIMESTAMP | UTC |
| ISO 8601 + offset | YYYY-MM-DDTHH:mm:ss-05:00 | TIMESTAMP | Convert to UTC |
| Date only | YYYY-MM-DD | DATE | N/A |
| Unix timestamp (s) | 1705315800 | TIMESTAMP | UTC |
| Unix timestamp (ms) | 1705315800000 | TIMESTAMP | UTC (div by 1000) |
| Custom format | MM/DD/YYYY | DATE | Parse with pattern |

**Note:** Replace YYYY-MM-DD with actual dates from ${platformName} API responses.

**Java Date Conversion:**
\`\`\`java
import java.time.*;
import java.time.format.DateTimeFormatter;

public class DateTypeMapper {

    public Instant parseDateTime(String value) {
        if (value == null || value.isEmpty()) {
            return null;
        }

        // Try ISO 8601 first
        try {
            return Instant.parse(value);
        } catch (DateTimeParseException e) {
            // Try other formats
        }

        // Try Unix timestamp
        if (value.matches("\\\\d+")) {
            long timestamp = Long.parseLong(value);
            if (timestamp > 10000000000L) {
                timestamp = timestamp / 1000; // milliseconds to seconds
            }
            return Instant.ofEpochSecond(timestamp);
        }

        throw new TypeMappingException("Cannot parse datetime: " + value);
    }
}
\`\`\`

#### 4.5 Null Value Handling

**IMPORTANT:** NULL is a value, not a data type. BigQuery and Snowflake do not have a "NULL type".

| Scenario | Source Value | BigQuery Handling | Snowflake Handling |
|----------|--------------|-------------------|-------------------|
| Explicit null | \`null\` | NULL value in column | NULL value in column |
| Missing field | (absent) | NULL value | NULL value |
| Empty string | \`""\` | Empty string \`""\` | Empty string \`""\` |
| Zero | \`0\` | \`0\` | \`0\` |
| False | \`false\` | \`FALSE\` | \`FALSE\` |
| Empty array | \`[]\` | Empty ARRAY | Empty ARRAY |

**Note:** All columns should be NULLABLE to handle null values. NULL is not a data type - it's a value that indicates "no data".

**Configuration:** Provide option to treat empty strings as NULL (platform-specific behavior).

#### 4.6 Schema Evolution

| Change Type | BigQuery Handling | Snowflake Handling |
|-------------|-------------------|-------------------|
| New field added | ALTER TABLE ADD COLUMN | ALTER TABLE ADD COLUMN |
| Field removed | Keep column (nullable) | Keep column (nullable) |
| Type widening | Compatible (int→bigint) | Compatible |
| Type narrowing | NOT compatible | NOT compatible |
| Rename field | Add new, deprecate old | Add new, deprecate old |

**Recommendation:** Always add columns as NULLABLE to handle schema evolution gracefully.`;
}
