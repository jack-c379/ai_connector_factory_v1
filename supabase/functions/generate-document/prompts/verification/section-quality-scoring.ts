// Quality Scoring Prompt
// Generates final quality assessment based on all verification checks

interface VerificationContext {
  extractedData: Record<string, unknown>;
  verificationResults?: {
    dataConsistency?: string;
    hallucinationCheck?: string;
    tableValidation?: string;
    codeSyntax?: string;
    crossReferences?: string;
  };
  generatedSections: Array<{
    id: string;
    agentType: string;
    content: string;
  }>;
}

export function qualityScoringPrompt(ctx: VerificationContext): string {
  const platformName = (ctx.extractedData.platformName as string) || 'Platform';

  const results = ctx.verificationResults || {};

  return `## Quality Scoring & Final Report

You are generating the final quality assessment for ${platformName} documentation.

### VERIFICATION RESULTS FROM PREVIOUS CHECKS:

**1. Data Consistency Check:**
${results.dataConsistency ? results.dataConsistency.substring(0, 2000) : 'Not completed'}

**2. Hallucination Check:**
${results.hallucinationCheck ? results.hallucinationCheck.substring(0, 2000) : 'Not completed'}

**3. Table Validation:**
${results.tableValidation ? results.tableValidation.substring(0, 2000) : 'Not completed'}

**4. Code Syntax Check:**
${results.codeSyntax ? results.codeSyntax.substring(0, 2000) : 'Not completed'}

**5. Cross-Reference Check:**
${results.crossReferences ? results.crossReferences.substring(0, 2000) : 'Not completed'}

### SCORING CRITERIA:

| Category | Weight | Description |
|----------|--------|-------------|
| Data Accuracy | 25% | Information matches extracted source data |
| Table Quality | 20% | Tables meet structure requirements, no placeholders |
| Code Quality | 20% | Java code is syntactically correct, production-ready |
| Consistency | 20% | Cross-document references match, no contradictions |
| Completeness | 15% | All required sections present with sufficient content |

### QUALITY THRESHOLDS:

- **PASS (80-100)**: High quality, ready for use. No critical issues.
- **WARNINGS (60-79)**: Acceptable quality but needs review. Has warning-level issues.
- **FAIL (<60)**: Insufficient quality. Has critical issues requiring regeneration.

### REGENERATION RULES:

Sections should be flagged for regeneration if:
1. Section score < 80
2. Has any critical issues (hallucinations, syntax errors, missing required tables)
3. Contradicts other documents
4. Contains placeholder values

Maximum 2 regeneration attempts per section.

### INSTRUCTIONS:

1. Extract scores from each verification check result
2. Calculate weighted overall score
3. Determine pass/warnings/fail status
4. Identify sections needing regeneration (priority: high/medium/low)
5. Generate actionable recommendations
6. Write executive summary

### OUTPUT FORMAT:

\`\`\`json
{
  "overallScore": 0-100,
  "status": "PASS|WARNINGS|FAIL",
  "breakdown": {
    "dataAccuracy": {
      "score": 0-100,
      "weight": 25,
      "issues": ["List of data accuracy issues"]
    },
    "tableQuality": {
      "score": 0-100,
      "weight": 20,
      "issues": ["List of table issues"]
    },
    "codeQuality": {
      "score": 0-100,
      "weight": 20,
      "issues": ["List of code issues"]
    },
    "consistency": {
      "score": 0-100,
      "weight": 20,
      "issues": ["List of consistency issues"]
    },
    "completeness": {
      "score": 0-100,
      "weight": 15,
      "issues": ["List of completeness issues"]
    }
  },
  "criticalIssues": [
    {
      "category": "hallucination|table|code|consistency",
      "location": "agentType/sectionId",
      "description": "Issue description",
      "impact": "Why this is critical"
    }
  ],
  "warnings": [
    {
      "category": "category",
      "location": "location",
      "description": "Warning description"
    }
  ],
  "sectionsToRegenerate": [
    {
      "agentType": "system_analysis|prd|tdd",
      "sectionId": "section_name",
      "reason": "Why regeneration is needed",
      "priority": "high|medium|low",
      "specificFixes": [
        "Specific thing to fix in regeneration"
      ]
    }
  ],
  "recommendations": [
    "Actionable recommendation 1",
    "Actionable recommendation 2"
  ],
  "executiveSummary": "2-3 sentence summary of document quality and next steps"
}
\`\`\`

Be objective and thorough. The quality score determines whether documents are ready for production use.`;
}
