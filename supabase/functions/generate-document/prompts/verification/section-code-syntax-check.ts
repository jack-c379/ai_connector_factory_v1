// Code Syntax Verification Prompt
// Validates all Java code examples are syntactically correct and production-ready

interface VerificationContext {
  generatedSections: Array<{
    id: string;
    agentType: string;
    title: string;
    content: string;
    order: number;
  }>;
}

export function codeSyntaxCheckPrompt(ctx: VerificationContext): string {
  // Extract all Java code blocks from generated content
  const codeBlocks: Array<{ location: string; code: string }> = [];

  for (const section of ctx.generatedSections) {
    const javaMatches = section.content.matchAll(/```java\s*([\s\S]*?)```/g);
    for (const match of javaMatches) {
      codeBlocks.push({
        location: `${section.agentType}/${section.id}`,
        code: match[1].trim(),
      });
    }
  }

  const codeBlocksFormatted = codeBlocks.map((block, i) => `
### Code Block ${i + 1} [${block.location}]
\`\`\`java
${block.code}
\`\`\`
`).join('\n');

  return `## Java Code Syntax Verification

You are a code review agent validating that all Java code examples are production-ready.

### CODE QUALITY REQUIREMENTS:

1. **Syntax Correctness**
   - Valid Java 11+ syntax
   - Balanced braces {} and parentheses ()
   - Proper semicolons on statements
   - Valid import statements
   - Correct class/method declarations

2. **Exception Handling**
   - Try-catch blocks for I/O and network operations
   - Specific exception types (not just Exception)
   - NO empty catch blocks
   - Proper exception propagation or handling

3. **Resource Management**
   - Try-with-resources for AutoCloseable (HttpClient, streams)
   - Proper cleanup in finally blocks if not using try-with-resources
   - No resource leaks

4. **Logging Best Practices**
   - Use Logger instead of System.out.println
   - Appropriate log levels (info, warn, error, debug)
   - Request/response logging for debugging

5. **Configuration Best Practices**
   - NO hardcoded credentials (API keys, passwords, secrets)
   - Configurable timeouts and limits
   - Environment-aware settings

6. **Code Style**
   - Consistent naming conventions (camelCase for methods/variables)
   - Proper indentation
   - JavaDoc comments on public methods

7. **Security Considerations**
   - No credential exposure in logs
   - Proper input validation
   - Safe string handling

### CODE BLOCKS TO VERIFY:

${codeBlocks.length === 0 ? 'No Java code blocks found in generated content.' : codeBlocksFormatted}

### VALIDATION CHECKLIST:

For each code block, verify:
- [ ] Braces are balanced
- [ ] Parentheses are balanced
- [ ] Statements end with semicolons
- [ ] No empty catch blocks
- [ ] No hardcoded credentials
- [ ] Proper exception handling
- [ ] Resource management is correct
- [ ] Method signatures are valid
- [ ] Import statements are plausible

### OUTPUT FORMAT:

\`\`\`json
{
  "passed": true/false,
  "codeBlocksFound": ${codeBlocks.length},
  "codeBlocksValid": 0,
  "overallCodeQuality": 0-100,
  "codeBlocksValidated": [
    {
      "blockNumber": 1,
      "location": "agentType/sectionId",
      "className": "ClassName if identifiable",
      "linesOfCode": 0,
      "syntaxValid": true/false,
      "exceptionHandlingValid": true/false,
      "resourceManagementValid": true/false,
      "noHardcodedCredentials": true/false,
      "issues": [
        {
          "line": 15,
          "issue": "Description of the problem",
          "severity": "critical|warning|info",
          "fix": "Suggested fix"
        }
      ],
      "qualityScore": 0-100
    }
  ],
  "commonIssues": [
    "Issues that appear in multiple code blocks"
  ],
  "recommendations": [
    "Suggestions for improving code quality"
  ],
  "summary": "Overall code quality assessment"
}
\`\`\`

Be thorough but practical. Focus on issues that would cause runtime errors or security vulnerabilities.`;
}
