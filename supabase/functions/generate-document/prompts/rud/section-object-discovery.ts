// RUD Section 2: Object Discovery & Schema Fetching
// How to discover available objects and their schemas

import { GenerationContext } from '../../agents/base-agent.ts';

export function objectDiscoveryPrompt(context: GenerationContext): string {
  const { platformName, extractedData } = context;
  const apiObjects = extractedData.apiObjects || [];
  const endpoints = extractedData.endpoints || [];

  return `
## 2. Object Discovery & Schema Fetching

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate comprehensive documentation for discovering objects and fetching schema information from **${platformName}**.

Write detailed content (400+ words) with platform-specific implementation details.

### Platform Context:
- Platform: ${platformName}
- Known Objects: ${JSON.stringify(apiObjects)}
- Known Endpoints: ${JSON.stringify(endpoints)}

### Required Content:

#### 2.1 Object Discovery Methods

**Method 1: REST API Discovery (if available)**
\`\`\`java
public class SchemaDiscoveryService {
    private final HttpClient httpClient;
    private final String baseUrl;
    private final String apiKey;

    /**
     * Fetch list of available objects/endpoints
     * Note: Not all platforms expose this - may need static configuration
     */
    public List<ObjectInfo> discoverObjects() throws Exception {
        // If platform has a metadata endpoint:
        HttpRequest request = HttpRequest.newBuilder()
            .uri(URI.create(baseUrl + "/metadata/objects"))
            .header("Authorization", "Bearer " + apiKey)
            .GET()
            .build();

        HttpResponse<String> response = httpClient.send(request,
            HttpResponse.BodyHandlers.ofString());

        // Parse and return object list
        return parseObjectList(response.body());
    }

    /**
     * Fetch schema for a specific object
     */
    public ObjectSchema describeObject(String objectName) throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
            .uri(URI.create(baseUrl + "/metadata/objects/" + objectName + "/describe"))
            .header("Authorization", "Bearer " + apiKey)
            .GET()
            .build();

        HttpResponse<String> response = httpClient.send(request,
            HttpResponse.BodyHandlers.ofString());

        return parseSchema(response.body());
    }
}
\`\`\`

**Method 2: Static Object Configuration (if no discovery API)**
\`\`\`java
public class StaticObjectRegistry {
    private static final Map<String, ObjectDefinition> SUPPORTED_OBJECTS = Map.ofEntries(
        // Core Objects (P0 - Required)
        Map.entry("customers", new ObjectDefinition("customers", "/v1/customers", true, true)),
        Map.entry("orders", new ObjectDefinition("orders", "/v1/orders", true, true)),
        Map.entry("products", new ObjectDefinition("products", "/v1/products", true, false)),
        // Add all supported objects...
    );

    public static class ObjectDefinition {
        public final String name;
        public final String endpoint;
        public final boolean incrementalSupported;
        public final boolean required;

        public ObjectDefinition(String name, String endpoint,
                               boolean incrementalSupported, boolean required) {
            this.name = name;
            this.endpoint = endpoint;
            this.incrementalSupported = incrementalSupported;
            this.required = required;
        }
    }
}
\`\`\`

#### 2.2 Complete Object Inventory

**MANDATORY:** List ALL ${platformName} objects (minimum 20 core objects, target 20-50+ for mature platforms).

**Core Objects (P0 - Required for Connector):**
| Object Name | API Endpoint | Description | Incremental Sync | Priority |
|-------------|--------------|-------------|------------------|----------|
(List 20+ core objects with details - must be comprehensive)

**Optional Objects (P1 - Recommended):**
| Object Name | API Endpoint | Description | Incremental Sync | Use Case |
|-------------|--------------|-------------|------------------|----------|
(List additional optional objects to reach 20-50+ total)

**Views/Reports (if applicable):**
| View Name | Endpoint | Description | Refresh Strategy |
|-----------|----------|-------------|------------------|
(List available views/reports)

#### 2.3 Schema Fetching Implementation

\`\`\`java
public class SchemaFetcher {
    private final ObjectMapper objectMapper = new ObjectMapper();

    /**
     * Fetch and parse schema from API response
     */
    public TableSchema fetchTableSchema(String objectName) throws Exception {
        // Make request to get sample data
        String sampleResponse = fetchSampleRecords(objectName, 1);

        // Infer schema from response
        JsonNode root = objectMapper.readTree(sampleResponse);
        JsonNode data = root.has("data") ? root.get("data") : root;

        List<ColumnDefinition> columns = new ArrayList<>();

        if (data.isArray() && data.size() > 0) {
            JsonNode sample = data.get(0);
            inferSchemaFromJson(sample, "", columns);
        }

        return new TableSchema(objectName, columns);
    }

    private void inferSchemaFromJson(JsonNode node, String prefix,
                                     List<ColumnDefinition> columns) {
        Iterator<Map.Entry<String, JsonNode>> fields = node.fields();
        while (fields.hasNext()) {
            Map.Entry<String, JsonNode> field = fields.next();
            String fieldName = prefix.isEmpty() ? field.getKey() : prefix + "." + field.getKey();
            JsonNode value = field.getValue();

            if (value.isObject()) {
                // Nested object - recurse or flatten
                inferSchemaFromJson(value, fieldName, columns);
            } else if (value.isArray()) {
                columns.add(new ColumnDefinition(fieldName, "ARRAY", inferArrayType(value)));
            } else {
                columns.add(new ColumnDefinition(fieldName, inferPrimitiveType(value), null));
            }
        }
    }

    private String inferPrimitiveType(JsonNode value) {
        if (value.isBoolean()) return "BOOLEAN";
        if (value.isInt() || value.isLong()) return "INTEGER";
        if (value.isFloat() || value.isDouble()) return "FLOAT";
        if (value.isTextual()) {
            String text = value.asText();
            // Check for timestamp patterns
            if (text.matches("\\\\d{4}-\\\\d{2}-\\\\d{2}T.*")) return "TIMESTAMP";
            if (text.matches("\\\\d{4}-\\\\d{2}-\\\\d{2}")) return "DATE";
            return "STRING";
        }
        return "STRING";
    }
}
\`\`\`

#### 2.4 Schema Evolution Handling

| Change Type | Detection Method | Handling Strategy |
|-------------|------------------|-------------------|
| New Field Added | Compare with cached schema | Auto-add column |
| Field Removed | Missing in new response | Mark as deprecated |
| Type Changed | Type mismatch | Widen type or version |
| Field Renamed | N/A (cannot detect) | Manual mapping |

\`\`\`java
public class SchemaEvolutionHandler {
    public SchemaChangeResult detectChanges(TableSchema oldSchema, TableSchema newSchema) {
        List<ColumnChange> changes = new ArrayList<>();

        // Detect new columns
        for (ColumnDefinition newCol : newSchema.getColumns()) {
            if (!oldSchema.hasColumn(newCol.getName())) {
                changes.add(new ColumnChange(ChangeType.ADDED, newCol));
            }
        }

        // Detect removed columns
        for (ColumnDefinition oldCol : oldSchema.getColumns()) {
            if (!newSchema.hasColumn(oldCol.getName())) {
                changes.add(new ColumnChange(ChangeType.REMOVED, oldCol));
            }
        }

        // Detect type changes
        for (ColumnDefinition newCol : newSchema.getColumns()) {
            ColumnDefinition oldCol = oldSchema.getColumn(newCol.getName());
            if (oldCol != null && !oldCol.getType().equals(newCol.getType())) {
                changes.add(new ColumnChange(ChangeType.TYPE_CHANGED, newCol, oldCol));
            }
        }

        return new SchemaChangeResult(changes);
    }
}
\`\`\`

#### 2.5 Metadata Caching Strategy

| Metadata Type | Cache Duration | Refresh Trigger |
|---------------|----------------|-----------------|
| Object List | 24 hours | Manual refresh |
| Object Schema | 1 hour | On schema error |
| Field Mappings | Persistent | Version update |

**IMPORTANT:**
- Base all object lists on actual ${platformName} API documentation
- Include ALL objects discoverable from the platform
- Specify which objects support incremental sync
- Note any objects that require special permissions

> **Sources:** Cite the actual ${platformName} API documentation URLs you referenced
`;
}
