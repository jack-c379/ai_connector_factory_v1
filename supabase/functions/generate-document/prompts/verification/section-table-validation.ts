// Table Structure Validation Prompt
// Verifies all tables meet required structure and formatting standards

interface VerificationContext {
  jobId: string;
  extractedData: Record<string, unknown>;
  generatedSections: Array<{
    id: string;
    agentType: string;
    title: string;
    content: string;
    order: number;
  }>;
}

export function tableValidationPrompt(ctx: VerificationContext): string {
  const platformName = (ctx.extractedData.platformName as string) || 'Platform';

  // Get all generated content
  const allContent = ctx.generatedSections
    .map(s => `[${s.agentType}/${s.id}]\n${s.content}`)
    .join('\n\n---\n\n');

  return `## Table Structure Validation

You are validating that all tables in the generated documentation meet required structure and quality standards.

### REQUIRED TABLE FORMATS:

#### 1. HTTP to DTS Error Code Matrix (TDD - Error Handling)
**Required Columns:** HTTP Status | Status Message | Description | DTS Error Code | Retryable | Resolution Steps
**Minimum Rows:** 10 (covering common HTTP status codes)
**Required Status Codes:** 400, 401, 403, 404, 408, 409, 429, 500, 502, 503, 504

#### 2. Competitor Comparison Table (TDD - Supported Objects)
**Required Columns:** Feature/Object | ${platformName} | Fivetran | Airbyte | CData
**Values Must Be:** Yes | Partial | No (or checkmarks)
**Minimum Rows:** 10 objects/features

#### 3. Data Type Mapping Table (TDD - Data Type Mapping)
**Required Columns:** Source Type | JSON Type | BigQuery Type | Snowflake Type | Notes
**Minimum Rows:** 8 common types
**Required Types:** String, Integer, Boolean, Decimal, Date, DateTime, Array, Object

#### 4. Rate Limits Table (TDD - Rate Limits)
**Required Columns:** Limit Type | Value | Scope | Reset Period
**Minimum Rows:** 3

#### 5. Pagination Strategy Table (TDD - Rate Limits)
**Required Columns:** Strategy | Parameter | Example | Use Case
**Strategies to Cover:** Cursor-based, Offset-based, Page-based (if applicable)

#### 6. API Objects Table (System Analysis - API Objects)
**Required Columns:** Object | Endpoint | Supports Incremental | Description
**Minimum Rows:** 5

#### 7. User Journey Table (PRD - User Stories)
**Required Columns:** Priority | Persona | Journey | Success Criteria
**Minimum Rows:** 4

#### 8. Success Metrics Table (PRD - Success Metrics)
**Required Columns:** Metric | Target | Measurement | Threshold
**Minimum Rows:** 4

### VALIDATION CRITERIA:

1. **Structure Requirements**
   - Tables must use markdown pipe format (| col1 | col2 |)
   - Header row must be present
   - Separator row must exist (|---|---|)
   - Consistent number of columns per row

2. **Content Requirements**
   - NO placeholder values (TBD, TODO, N/A, XXX, [INSERT])
   - All cells must have meaningful content
   - Numeric values where expected
   - Proper capitalization

3. **Completeness Requirements**
   - Minimum row counts as specified
   - All required columns present
   - No missing critical data

### GENERATED CONTENT TO VALIDATE:

${allContent.substring(0, 20000)}

### OUTPUT FORMAT:

\`\`\`json
{
  "passed": true/false,
  "score": 0-100,
  "tablesFound": 0,
  "tablesValid": 0,
  "tablesValidated": [
    {
      "section": "agentType/sectionId",
      "tableName": "HTTP Status to DTS Error Code",
      "valid": true/false,
      "rowCount": 0,
      "columnCount": 0,
      "hasRequiredColumns": true/false,
      "missingColumns": ["column names"],
      "hasPlaceholders": true/false,
      "placeholdersFound": ["TBD in row 3"],
      "issues": ["Specific issue descriptions"]
    }
  ],
  "missingRequiredTables": [
    {
      "tableName": "Competitor Comparison",
      "expectedInSection": "tdd/supported_objects",
      "severity": "critical|warning"
    }
  ],
  "summary": "Overall table validation summary"
}
\`\`\`

Be thorough in checking each table against its requirements. Tables are critical for documentation quality.`;
}
