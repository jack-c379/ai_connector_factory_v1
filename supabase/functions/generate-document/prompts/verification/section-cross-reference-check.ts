// Cross-Reference Validation Prompt
// Ensures consistency across all generated documents (System Analysis, PRD, TDD)

interface VerificationContext {
  extractedData: Record<string, unknown>;
  systemAnalysis?: {
    sections: Record<string, string>;
  };
  prd?: {
    sections: Record<string, string>;
  };
  tdd?: {
    sections: Record<string, string>;
  };
}

export function crossReferenceCheckPrompt(ctx: VerificationContext): string {
  const platformName = (ctx.extractedData.platformName as string) || 'Platform';

  // Get section summaries from each document
  const saSections = ctx.systemAnalysis?.sections || {};
  const prdSections = ctx.prd?.sections || {};
  const tddSections = ctx.tdd?.sections || {};

  const saPreview = Object.entries(saSections)
    .map(([k, v]) => `[${k}]: ${(v as string).substring(0, 500)}...`)
    .join('\n\n');

  const prdPreview = Object.entries(prdSections)
    .map(([k, v]) => `[${k}]: ${(v as string).substring(0, 500)}...`)
    .join('\n\n');

  const tddPreview = Object.entries(tddSections)
    .map(([k, v]) => `[${k}]: ${(v as string).substring(0, 500)}...`)
    .join('\n\n');

  return `## Cross-Reference Validation

You are verifying consistency across all three generated documents for ${platformName}.

### DOCUMENTS TO CROSS-REFERENCE:

**System Analysis** (${Object.keys(saSections).length} sections):
${saPreview.substring(0, 4000)}

---

**PRD** (${Object.keys(prdSections).length} sections):
${prdPreview.substring(0, 4000)}

---

**TDD** (${Object.keys(tddSections).length} sections):
${tddPreview.substring(0, 4000)}

### CROSS-REFERENCE CHECKS:

1. **Authentication Consistency**
   - System Analysis Section 2 (Authentication) vs TDD Section 1 (Authentication)
   - Same authentication methods listed
   - Matching OAuth flows and endpoints
   - Consistent token types and lifetimes

2. **API Objects Consistency**
   - System Analysis Section 4 (API Objects) vs TDD Section 2 (Supported Objects)
   - Same objects listed in both
   - Matching field definitions
   - Consistent sync capabilities

3. **Rate Limits Consistency**
   - System Analysis Section 5 (Pagination/Rate Limits) vs TDD Section 5 (Rate Limits)
   - Same rate limit values
   - Matching header names
   - Consistent retry strategies

4. **Error Handling Consistency**
   - System Analysis Section 6 (Error Handling) vs TDD Section 6 (Error Handling)
   - Same HTTP status codes covered
   - Matching DTS error code mappings
   - Consistent resolution steps

5. **Data Types Consistency**
   - System Analysis Section 7 (Data Types) vs TDD Section 4 (Data Type Mapping)
   - Same type mappings to BigQuery/Snowflake
   - Consistent handling of complex types

6. **Technical Requirements Alignment**
   - PRD Section 6 (Technical Requirements) vs TDD overall
   - Architecture alignment
   - Feature parity between requirements and design
   - No conflicting implementation approaches

7. **Timeline vs Complexity**
   - PRD Section 9 (Timeline) vs TDD Section 8 (Implementation Approach)
   - Timeline is realistic given TDD complexity
   - Phase descriptions align

### CONSISTENCY SCORING:

- **Full Match**: Both documents say the same thing = 100%
- **Partial Match**: Minor differences but no conflicts = 75%
- **Inconsistent**: Different values or approaches = 25%
- **Contradictory**: Direct conflicts = 0%

### OUTPUT FORMAT:

\`\`\`json
{
  "passed": true/false,
  "score": 0-100,
  "crossReferences": [
    {
      "topic": "Authentication",
      "documents": ["System Analysis 2", "TDD 1"],
      "consistent": true/false,
      "matchLevel": "full|partial|inconsistent|contradictory",
      "discrepancies": [
        "Specific discrepancy description"
      ],
      "saValue": "What System Analysis says",
      "tddValue": "What TDD says"
    },
    {
      "topic": "API Objects",
      "documents": ["System Analysis 4", "TDD 2"],
      "consistent": true/false,
      "matchLevel": "full|partial|inconsistent|contradictory",
      "discrepancies": [],
      "objectCountSA": 15,
      "objectCountTDD": 12,
      "missingInTDD": ["Objects in SA but not TDD"],
      "extraInTDD": ["Objects in TDD but not SA"]
    }
  ],
  "criticalInconsistencies": [
    {
      "topic": "Topic name",
      "issue": "Description of critical inconsistency",
      "impact": "How this affects implementation"
    }
  ],
  "minorInconsistencies": [
    "List of minor differences that don't impact implementation"
  ],
  "recommendations": [
    "How to resolve inconsistencies"
  ],
  "summary": "Overall consistency assessment"
}
\`\`\`

Focus on inconsistencies that would cause implementation confusion or errors. Minor stylistic differences are acceptable.`;
}
