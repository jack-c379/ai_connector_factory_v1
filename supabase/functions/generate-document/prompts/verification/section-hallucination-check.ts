// Hallucination Detection Prompt
// Identifies fabricated information not supported by the source data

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
  verificationResults?: {
    dataConsistency?: string;
  };
}

export function hallucinationCheckPrompt(ctx: VerificationContext): string {
  const platformName = (ctx.extractedData.platformName as string) || 'Unknown Platform';

  const techDetails = ctx.extractedData.technicalDetails as Record<string, unknown> || {};
  const features = ctx.extractedData.keyFeatures || [];
  const endpoints = techDetails.endpoints || [];
  const objects = techDetails.apiObjects || [];

  // Get all generated content
  const allContent = ctx.generatedSections
    .map(s => `[${s.agentType}/${s.id}]\n${s.content}`)
    .join('\n\n---\n\n');

  return `## Hallucination Detection

You are a fact-checking agent identifying any FABRICATED information in the generated documentation.

A hallucination is content that:
- Invents specific URLs, endpoints, or API paths not in the source
- Claims features or capabilities not documented
- Makes up specific numbers (rate limits, quotas, timeouts)
- Creates fictional API objects or fields
- Fabricates code examples with incorrect method names
- Invents integration patterns not supported

### VERIFIED SOURCE DATA:

**Platform:** ${platformName}

**Known Features:**
${JSON.stringify(features, null, 2)}

**Known API Objects:**
${JSON.stringify(objects, null, 2)}

**Known Endpoints:**
${JSON.stringify(endpoints, null, 2)}

**Raw Extracted Content (reference):**
\`\`\`
${(ctx.extractedData.rawContent as string || '').substring(0, 8000)}
\`\`\`

### GENERATED CONTENT TO CHECK:

${allContent.substring(0, 15000)}

### DETECTION CRITERIA:

1. **Fabricated URLs/Endpoints**
   - URLs that don't match the platform's domain pattern
   - API paths not found in source documentation
   - Webhooks or callback URLs without evidence

2. **Invented Features**
   - Capabilities not mentioned in extracted features
   - Integration methods without source evidence
   - Sync modes not documented

3. **Made-up Metrics/Numbers**
   - Rate limits without source citation
   - Performance numbers not from documentation
   - Timeout values not in source
   - Batch sizes without evidence

4. **Fictional API Objects**
   - Objects not in the extracted list
   - Field names not documented
   - Relationships not evidenced

5. **Unsupported Technical Claims**
   - Authentication methods not documented
   - Pagination strategies without evidence
   - Error codes not from source

6. **Invalid Retry Classifications**
   - 4XX errors (except 429) marked as retryable - CRITICAL ERROR
   - 401 marked as retryable (should trigger re-auth, not retry)
   - 408, 409, 422, 423 marked as retryable
   - Only 429 and 5XX should ever be retryable

7. **Fabricated Token Expiry Times**
   - Specific token lifetime claims (e.g., "3600 seconds", "1 hour") without source citation
   - Claims like "tokens expire after X" when source doesn't document expiry
   - Mark as hallucination if expiry time is stated but not in extracted data

### IMPORTANT GUIDELINES:

- Standard industry patterns (OAuth 2.0 flows, HTTP status codes, common error handling) are NOT hallucinations
- Generic best practices and recommendations are acceptable
- Only flag SPECIFIC claims that contradict or exceed source data
- Consider that some details may be reasonably inferred from context

### OUTPUT FORMAT:

\`\`\`json
{
  "passed": true/false,
  "hallucinationsFound": [
    {
      "content": "The specific fabricated content",
      "location": "agentType/sectionId",
      "sectionId": "section_name",
      "agentType": "system_analysis|prd|tdd",
      "reason": "Why this is considered a hallucination",
      "severity": "critical|warning",
      "suggestedAction": "Remove|Verify|Mark as assumption"
    }
  ],
  "verifiedClaims": [
    "List of specific claims that were verified against source data"
  ],
  "uncertainClaims": [
    "Claims that could not be verified but may be reasonable"
  ],
  "summary": "Overall hallucination assessment"
}
\`\`\`

Be rigorous but reasonable. Focus on catching genuinely fabricated information that could mislead implementation.`;
}
