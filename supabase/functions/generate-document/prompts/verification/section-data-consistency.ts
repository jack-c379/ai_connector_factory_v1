// Data Consistency Verification Prompt
// Validates that generated documents accurately reflect the extracted data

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

export function dataConsistencyPrompt(ctx: VerificationContext): string {
  const platformName = (ctx.extractedData.platformName as string) || 'Unknown Platform';
  const baseUrl = (ctx.extractedData.baseUrl as string) || '';
  const version = (ctx.extractedData.version as string) || '';

  const techDetails = ctx.extractedData.technicalDetails as Record<string, unknown> || {};
  const authMethods = (techDetails.authentication as Record<string, unknown>)?.methods || [];
  const apiObjects = techDetails.apiObjects || [];
  const rateLimits = techDetails.rateLimits || {};

  // Truncate generated sections for prompt
  const sectionSummaries = ctx.generatedSections.map(s => ({
    id: s.id,
    agent: s.agentType,
    preview: s.content.substring(0, 1500),
  }));

  return `## Data Consistency Verification

You are a quality assurance agent verifying that generated documentation accurately reflects the source data.

### SOURCE OF TRUTH - Extracted Data:

**Platform Information:**
- Platform Name: "${platformName}"
- Base URL: "${baseUrl}"
- Version: "${version}"

**Technical Details:**
- Authentication Methods: ${JSON.stringify(authMethods, null, 2)}
- API Objects: ${JSON.stringify(apiObjects, null, 2)}
- Rate Limits: ${JSON.stringify(rateLimits, null, 2)}

**Full Extracted Data:**
\`\`\`json
${JSON.stringify(ctx.extractedData, null, 2).substring(0, 5000)}
\`\`\`

### GENERATED CONTENT TO VERIFY:

${sectionSummaries.map(s => `
#### [${s.agent.toUpperCase()}] ${s.id}
\`\`\`
${s.preview}...
\`\`\`
`).join('\n')}

### VERIFICATION TASKS:

1. **Platform Name Consistency**
   - Verify "${platformName}" is used consistently throughout all documents
   - Flag any variations, typos, or incorrect names
   - Check that the platform name is not confused with similar platforms

2. **URL/Endpoint Accuracy**
   - Verify base URL "${baseUrl}" is correctly referenced
   - Check that API endpoints are consistent with the source
   - Flag any fabricated or incorrect URLs

3. **Version Consistency**
   - Verify version "${version}" is correctly referenced where applicable
   - Check API versioning in endpoints matches

4. **Authentication Method Accuracy**
   - Verify documented auth methods match extracted: ${JSON.stringify(authMethods)}
   - Check OAuth endpoints/flows are accurate
   - Verify API key formats are correct

5. **API Objects Verification**
   - Verify all mentioned objects exist in extracted list
   - Flag any objects not found in source data
   - Check object field names are accurate

6. **Rate Limits Accuracy**
   - Verify rate limit values match extracted data
   - Check for any fabricated rate limit numbers

7. **Partitioning Claims Validation**
   - For each object claimed to support "DateTime Partitioning":
     - Verify the filter field exists in extracted API objects
     - Verify filter syntax is documented in extracted data
     - Flag if datetime filtering claimed but no filter documentation found
   - Default assumption: If filtering not explicitly documented, should be "No"

### OUTPUT FORMAT:

You MUST respond with a JSON block containing your verification results:

\`\`\`json
{
  "passed": true/false,
  "score": 0-100,
  "platformNameConsistent": true/false,
  "urlsAccurate": true/false,
  "authMethodsAccurate": true/false,
  "objectsVerified": true/false,
  "issues": [
    {
      "type": "inconsistency",
      "severity": "critical|warning|info",
      "location": "agentType/sectionId",
      "sectionId": "section_name",
      "agentType": "system_analysis|prd|tdd",
      "expected": "value from extracted data",
      "found": "value in generated content",
      "message": "Description of the inconsistency"
    }
  ],
  "summary": "Overall data consistency assessment in 1-2 sentences"
}
\`\`\`

Be thorough but fair. Only flag issues where the generated content contradicts or misrepresents the source data. Minor stylistic differences are acceptable.`;
}
