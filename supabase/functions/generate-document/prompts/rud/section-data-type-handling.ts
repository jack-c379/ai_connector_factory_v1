// RUD Section 7: Data Type Handling & Nested Structures
// How to handle complex data types and nested JSON

import { GenerationContext } from '../../agents/base-agent.ts';

export function dataTypeHandlingPrompt(context: GenerationContext): string {
  const { platformName } = context;

  return `
## 7. Data Type Handling & Nested Structures

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate comprehensive data type handling documentation for **${platformName}** connector.

Write detailed content (400+ words) with platform-specific data type mappings.

### Required Content:

#### 7.1 ${platformName} to BigQuery Data Type Mapping

| ${platformName} Type | Description | BigQuery Type | Transformation Required |
|---------------------|-------------|---------------|------------------------|
| String | Text values, IDs | STRING | None |
| Integer | Whole numbers | INT64 | None |
| Float/Decimal | Decimal values | FLOAT64 | None |
| Boolean | true/false | BOOL | None |
| Unix Timestamp | Seconds since epoch | TIMESTAMP | \`TIMESTAMP_SECONDS(value)\` |
| ISO Date String | "YYYY-MM-DD" | DATE | \`PARSE_DATE('%Y-%m-%d', value)\` |
| ISO DateTime | "YYYY-MM-DDTHH:mm:ssZ" | TIMESTAMP | \`PARSE_TIMESTAMP('%Y-%m-%dT%H:%M:%SZ', value)\` |
| Array | List of values | ARRAY<TYPE> | Repeated field |
| Nested Object | Embedded JSON | STRUCT/RECORD | Flatten or nested |
| Enum | Predefined values | STRING | None |
| Currency Amount | Cents/smallest unit | INT64 | Store as-is, document unit |

#### 7.2 Nested vs Flat Structure Handling

**${platformName} Nested Response Example:**
\`\`\`json
{
  "id": "ch_1ABC123",
  "amount": 5000,
  "currency": "usd",
  "payment_method_details": {
    "card": {
      "brand": "visa",
      "last4": "4242",
      "checks": {
        "cvc_check": "pass",
        "address_check": "pass"
      }
    }
  },
  "customer": {
    "id": "cus_123",
    "email": "customer@example.com"
  }
}
\`\`\`

**Option 1: Nested STRUCT in BigQuery**
\`\`\`sql
CREATE TABLE charges (
  id STRING,
  amount INT64,
  currency STRING,
  payment_method_details STRUCT<
    card STRUCT<
      brand STRING,
      last4 STRING,
      checks STRUCT<
        cvc_check STRING,
        address_check STRING
      >
    >
  >,
  customer STRUCT<
    id STRING,
    email STRING
  >
);

-- Query nested data
SELECT
  id,
  amount,
  payment_method_details.card.brand AS card_brand,
  payment_method_details.card.checks.cvc_check AS cvc_result
FROM charges;
\`\`\`

**Option 2: Flattened Structure**
\`\`\`sql
CREATE TABLE charges_flat (
  id STRING,
  amount INT64,
  currency STRING,
  card_brand STRING,
  card_last4 STRING,
  card_cvc_check STRING,
  card_address_check STRING,
  customer_id STRING,
  customer_email STRING
);
\`\`\`

#### 7.3 Data Transformation Implementation

\`\`\`java
public class DataTransformer {
    private final ObjectMapper objectMapper;

    /**
     * Transform nested JSON to BigQuery-compatible format
     */
    public Map<String, Object> transformRecord(JsonNode source, SchemaConfig config) {
        Map<String, Object> result = new LinkedHashMap<>();

        for (FieldMapping mapping : config.getMappings()) {
            Object value = extractValue(source, mapping.getSourcePath());
            Object transformed = transformValue(value, mapping.getTargetType());
            result.put(mapping.getTargetField(), transformed);
        }

        return result;
    }

    /**
     * Extract value from nested path (e.g., "payment_method_details.card.brand")
     */
    private Object extractValue(JsonNode node, String path) {
        String[] parts = path.split("\\\\.");
        JsonNode current = node;

        for (String part : parts) {
            if (current == null || current.isNull()) return null;

            if (part.contains("[")) {
                // Handle array index: "items[0]"
                int bracketIdx = part.indexOf('[');
                String fieldName = part.substring(0, bracketIdx);
                int arrayIdx = Integer.parseInt(
                    part.substring(bracketIdx + 1, part.length() - 1));
                current = current.get(fieldName);
                if (current != null && current.isArray()) {
                    current = current.get(arrayIdx);
                }
            } else {
                current = current.get(part);
            }
        }

        return jsonNodeToJava(current);
    }

    /**
     * Transform value to target BigQuery type
     */
    private Object transformValue(Object value, String targetType) {
        if (value == null) return null;

        return switch (targetType) {
            case "TIMESTAMP" -> {
                if (value instanceof Number) {
                    // Unix timestamp (seconds)
                    yield Instant.ofEpochSecond(((Number) value).longValue())
                        .toString();
                } else if (value instanceof String) {
                    yield value; // Assume ISO format
                }
                yield null;
            }
            case "DATE" -> {
                if (value instanceof String) {
                    yield LocalDate.parse((String) value).toString();
                }
                yield null;
            }
            case "INT64" -> {
                if (value instanceof Number) {
                    yield ((Number) value).longValue();
                }
                yield null;
            }
            case "FLOAT64" -> {
                if (value instanceof Number) {
                    yield ((Number) value).doubleValue();
                }
                yield null;
            }
            case "BOOL" -> {
                if (value instanceof Boolean) {
                    yield value;
                }
                yield null;
            }
            default -> value.toString();
        };
    }
}
\`\`\`

#### 7.4 Array Handling

\`\`\`java
public class ArrayHandler {
    /**
     * Handle array fields - can be stored as:
     * 1. JSON string
     * 2. Repeated field in BigQuery
     * 3. Separate normalized table
     */

    // Option 1: Store as JSON string
    public String arrayToJsonString(JsonNode array) {
        return objectMapper.writeValueAsString(array);
    }

    // Option 2: Extract for repeated field
    public List<Map<String, Object>> arrayToRepeatedField(JsonNode array,
                                                          FieldMapping mapping) {
        List<Map<String, Object>> result = new ArrayList<>();
        for (JsonNode element : array) {
            result.add(transformRecord(element, mapping.getNestedSchema()));
        }
        return result;
    }

    // Option 3: Normalize to separate table
    public List<NormalizedRecord> normalizeArray(String parentId, String fieldName,
                                                  JsonNode array) {
        List<NormalizedRecord> records = new ArrayList<>();
        int index = 0;
        for (JsonNode element : array) {
            records.add(new NormalizedRecord(
                UUID.randomUUID().toString(),
                parentId,
                fieldName,
                index++,
                objectMapper.writeValueAsString(element)
            ));
        }
        return records;
    }
}
\`\`\`

#### 7.5 Currency Amount Handling

**IMPORTANT:** ${platformName} stores amounts in smallest currency unit (cents for USD).

| Currency | Example API Value | Actual Amount | BigQuery Storage |
|----------|------------------|---------------|------------------|
| USD | 1000 | $10.00 | Store 1000 (INT64) |
| EUR | 1000 | €10.00 | Store 1000 (INT64) |
| JPY | 1000 | ¥1000 | Store 1000 (zero-decimal) |

\`\`\`java
public class CurrencyHandler {
    private static final Set<String> ZERO_DECIMAL_CURRENCIES = Set.of(
        "JPY", "KRW", "VND", "BIF", "CLP", "DJF", "GNF", "ISK",
        "KMF", "MGA", "PYG", "RWF", "UGX", "XAF", "XOF", "XPF"
    );

    /**
     * Convert API amount to display amount
     * Note: Store raw value in DB, convert only for display
     */
    public BigDecimal toDisplayAmount(long amountInSmallestUnit, String currency) {
        if (ZERO_DECIMAL_CURRENCIES.contains(currency.toUpperCase())) {
            return BigDecimal.valueOf(amountInSmallestUnit);
        }
        return BigDecimal.valueOf(amountInSmallestUnit)
            .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
    }

    /**
     * For BigQuery, add a computed column for display amount
     */
    public String getBigQueryComputedColumn() {
        return """
            CASE
                WHEN currency IN ('JPY', 'KRW', 'VND') THEN CAST(amount AS FLOAT64)
                ELSE CAST(amount AS FLOAT64) / 100
            END AS amount_display
            """;
    }
}
\`\`\`

#### 7.6 Null Handling

| Scenario | Handling |
|----------|----------|
| Field missing in JSON | Map to NULL |
| Field is null | Map to NULL |
| Empty string | Preserve as empty string or convert to NULL |
| Empty array | Preserve as empty array or NULL based on config |

\`\`\`java
public class NullHandler {
    private final boolean treatEmptyAsNull;

    public Object handleNull(Object value, String fieldType) {
        if (value == null) return null;

        if (treatEmptyAsNull) {
            if (value instanceof String && ((String) value).isEmpty()) {
                return null;
            }
            if (value instanceof Collection && ((Collection<?>) value).isEmpty()) {
                return null;
            }
        }

        return value;
    }
}
\`\`\`

#### 7.7 Schema Definition Example

\`\`\`json
{
  "tableName": "charges",
  "fields": [
    {"name": "id", "type": "STRING", "mode": "REQUIRED"},
    {"name": "amount", "type": "INT64", "mode": "REQUIRED"},
    {"name": "currency", "type": "STRING", "mode": "REQUIRED"},
    {"name": "created", "type": "TIMESTAMP", "mode": "REQUIRED"},
    {"name": "card_brand", "type": "STRING", "mode": "NULLABLE",
     "sourcePath": "payment_method_details.card.brand"},
    {"name": "card_last4", "type": "STRING", "mode": "NULLABLE",
     "sourcePath": "payment_method_details.card.last4"},
    {"name": "customer_id", "type": "STRING", "mode": "NULLABLE",
     "sourcePath": "customer.id"},
    {"name": "metadata", "type": "JSON", "mode": "NULLABLE"}
  ]
}
\`\`\`

> **Sources:** Cite the actual ${platformName} API data type documentation URLs you referenced
`;
}
