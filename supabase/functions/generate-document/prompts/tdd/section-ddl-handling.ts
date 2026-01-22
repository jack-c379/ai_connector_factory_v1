// TDD - Section 13: DDL Handling (Schema Evolution)
// Column renames, deletes, type changes, and error codes

import { GenerationContext } from '../../agents/base-agent.ts';

export function ddlHandlingPrompt(ctx: GenerationContext): string {
  const { platformName } = ctx;

  return `## 13. DDL Handling (Schema Evolution)

**REFERENCE FORMAT:** Match Google DTS TDD format (HubSpot/Klaviyo reference).

Document DDL (Data Definition Language) handling strategies for "${platformName}" connector schema evolution.

Write extremely detailed content (600+ words) including:

### 13.1 Schema Evolution Overview

\`\`\`mermaid
flowchart TD
    A[Sync Start] --> B[Fetch Source Schema]
    B --> C{Compare with Target}

    C -->|New Column| D[Add Column to BigQuery]
    C -->|Column Removed| E[Mark as Deprecated]
    C -->|Type Changed| F{Type Compatible?}
    C -->|Column Renamed| G[Cannot Auto-Detect]
    C -->|No Changes| H[Continue Sync]

    F -->|Yes| I[Widen Type]
    F -->|No| J[Create Version Column]

    D --> H
    E --> H
    I --> H
    J --> H
    G --> K[Log Warning]
    K --> H
\`\`\`

### 13.2 Column Operations Handling

#### 13.2.1 New Column Added

| Scenario | Detection | BigQuery Action | DTS Behavior |
|----------|-----------|-----------------|--------------|
| New field in ${platformName} | Schema comparison | ALTER TABLE ADD COLUMN | Automatic |
| New custom field | Metadata API | ALTER TABLE ADD COLUMN | Automatic |
| New nested field | JSON parsing | Add to STRUCT or JSON | Configurable |

**Implementation:**
\`\`\`java
public class SchemaEvolutionHandler {

    public void handleNewColumn(String tableName, ColumnDefinition newColumn) {
        // Generate ALTER statement
        String alterSql = String.format(
            "ALTER TABLE \`%s.%s.%s\` ADD COLUMN %s %s",
            projectId, datasetId, tableName,
            newColumn.getName(), toBigQueryType(newColumn.getType())
        );

        // Execute DDL
        bigQueryClient.query(QueryJobConfiguration.of(alterSql));

        // Log schema change
        logger.info("Added column {} to table {}", newColumn.getName(), tableName);
    }
}
\`\`\`

#### 13.2.2 Column Removed

| Scenario | Detection | BigQuery Action | DTS Behavior |
|----------|-----------|-----------------|--------------|
| Field removed from API | Missing in response | Keep column, fill NULL | Graceful |
| Custom field deleted | Metadata API | Keep column, fill NULL | Graceful |
| Object deprecated | API returns 404 | Mark table deprecated | Alert |

**Policy:** DTS does NOT drop columns automatically to preserve historical data.

\`\`\`java
public void handleRemovedColumn(String tableName, String columnName) {
    // Do NOT drop column - preserve historical data
    logger.warn("Column {} no longer in source schema for table {}. " +
                "Column retained, new rows will have NULL values.",
                columnName, tableName);

    // Optionally add metadata
    updateColumnDescription(tableName, columnName,
        "DEPRECATED: No longer present in source API as of " + Instant.now());
}
\`\`\`

#### 13.2.3 Column Type Changed

| From Type | To Type | Compatible | BigQuery Action |
|-----------|---------|------------|-----------------|
| INT64 | FLOAT64 | Yes | Widen type |
| STRING | INT64 | No | Version column |
| BOOL | STRING | Yes | Widen type |
| DATE | TIMESTAMP | Yes | Widen type |
| TIMESTAMP | STRING | Yes | Widen type |
| ARRAY | STRING | No | Version column |

**Type Widening:**
\`\`\`java
public void handleTypeChange(String tableName, ColumnDefinition oldCol,
                             ColumnDefinition newCol) {
    if (isCompatibleWidening(oldCol.getType(), newCol.getType())) {
        // Widen the column type
        String alterSql = String.format(
            "ALTER TABLE \`%s.%s.%s\` ALTER COLUMN %s SET DATA TYPE %s",
            projectId, datasetId, tableName,
            oldCol.getName(), toBigQueryType(newCol.getType())
        );
        bigQueryClient.query(QueryJobConfiguration.of(alterSql));
    } else {
        // Create versioned column
        String versionedName = oldCol.getName() + "_v2";
        handleNewColumn(tableName, new ColumnDefinition(versionedName, newCol.getType()));
        logger.warn("Incompatible type change for {}.{}. Created {} with new type.",
                    tableName, oldCol.getName(), versionedName);
    }
}
\`\`\`

#### 13.2.4 Column Renamed

| Scenario | Detection | DTS Behavior |
|----------|-----------|--------------|
| Simple rename | Cannot auto-detect | Treated as add + remove |
| Rename with mapping | User configuration | Use mapping table |

**Note:** Column renames cannot be automatically detected. Users must configure rename mappings manually.

### 13.3 Error Codes for DDL Issues

| Error Code | Description | Cause | Resolution |
|------------|-------------|-------|------------|
| DDL_001 | Schema mismatch | Source schema changed | Run schema refresh |
| DDL_002 | Type incompatible | Cannot widen type | Manual intervention |
| DDL_003 | Column limit exceeded | BigQuery 10K column limit | Archive unused columns |
| DDL_004 | Table not found | Table dropped externally | Recreate table |
| DDL_005 | Permission denied | Missing ALTER permission | Grant BigQuery Editor |
| DDL_006 | Nested depth exceeded | STRUCT too deep | Flatten structure |

### 13.4 Schema Comparison Logic

\`\`\`java
public class SchemaComparator {

    public SchemaChangeSet compare(TableSchema source, TableSchema target) {
        SchemaChangeSet changes = new SchemaChangeSet();

        // Find new columns
        for (ColumnDefinition srcCol : source.getColumns()) {
            if (!target.hasColumn(srcCol.getName())) {
                changes.addNewColumn(srcCol);
            }
        }

        // Find removed columns
        for (ColumnDefinition tgtCol : target.getColumns()) {
            if (!source.hasColumn(tgtCol.getName()) &&
                !tgtCol.getName().startsWith("_")) { // Skip system columns
                changes.addRemovedColumn(tgtCol);
            }
        }

        // Find type changes
        for (ColumnDefinition srcCol : source.getColumns()) {
            ColumnDefinition tgtCol = target.getColumn(srcCol.getName());
            if (tgtCol != null && !srcCol.getType().equals(tgtCol.getType())) {
                changes.addTypeChange(tgtCol, srcCol);
            }
        }

        return changes;
    }
}
\`\`\`

### 13.5 Schema Evolution Configuration

| Setting | Default | Description |
|---------|---------|-------------|
| auto_add_columns | true | Automatically add new columns |
| preserve_removed | true | Keep columns removed from source |
| auto_widen_types | true | Automatically widen compatible types |
| fail_on_incompatible | false | Fail sync on incompatible changes |
| schema_refresh_interval | 1 hour | How often to check for changes |

### 13.6 DDL Audit Trail

All schema changes are logged to BigQuery audit table:

| Timestamp | Table | Change Type | Column | Old Type | New Type | Status |
|-----------|-------|-------------|--------|----------|----------|--------|
| {ISO_TIMESTAMP} | contacts | ADD | custom_field_1 | N/A | STRING | SUCCESS |
| {ISO_TIMESTAMP} | deals | TYPE_CHANGE | amount | INT64 | FLOAT64 | SUCCESS |
| {ISO_TIMESTAMP} | accounts | DEPRECATE | old_field | STRING | N/A | WARNING |

> **Sources:** Cite BigQuery DDL documentation and ${platformName} schema change documentation`;
}
