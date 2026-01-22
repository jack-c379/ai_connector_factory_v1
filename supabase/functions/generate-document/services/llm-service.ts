// LLM Service - Wrapper for Anthropic and Groq APIs

import Anthropic from 'npm:@anthropic-ai/sdk@0.32.1';

interface LlmServiceConfig {
  anthropicKey?: string;
  groqKey?: string;
  model?: string;
}

interface GenerationOptions {
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  systemPrompt?: string;
  timeout?: number; // ms, default 120000 (2 minutes)
}

// Helper to add timeout to promises
function withTimeout<T>(promise: Promise<T>, timeoutMs: number, operation: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${operation} timed out after ${timeoutMs}ms`)), timeoutMs)
    ),
  ]);
}

export class LlmService {
  private anthropicClient?: Anthropic;
  private groqKey?: string;
  private defaultModel: string;

  constructor(config: LlmServiceConfig) {
    if (config.anthropicKey) {
      this.anthropicClient = new Anthropic({ apiKey: config.anthropicKey });
    }
    this.groqKey = config.groqKey;
    this.defaultModel = config.model || 'claude-sonnet-4-20250514';
  }

  /**
   * Generate content using Anthropic Claude
   */
  async generateWithAnthropic(
    prompt: string,
    options: GenerationOptions = {}
  ): Promise<{ content: string; tokensUsed: number }> {
    if (!this.anthropicClient) {
      throw new Error('Anthropic client not initialized');
    }

    const timeout = options.timeout || 120000; // 2 minutes default for section generation
    console.log(`[LLM] Starting Anthropic generation (timeout: ${timeout}ms)`);
    const startTime = Date.now();

    try {
      const requestOptions: Anthropic.Messages.MessageCreateParams = {
        model: this.defaultModel,
        max_tokens: options.maxTokens || 8000,
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      };

      // Add optional parameters only if provided
      if (options.temperature !== undefined) {
        requestOptions.temperature = options.temperature;
      }
      if (options.topP !== undefined) {
        requestOptions.top_p = options.topP;
      }

      const response = await withTimeout(
        this.anthropicClient.messages.create(requestOptions),
        timeout,
        'Anthropic API call'
      );

      const content = response.content[0].type === 'text' ? response.content[0].text : '';
      const tokensUsed = (response.usage?.input_tokens || 0) + (response.usage?.output_tokens || 0);

      console.log(`[LLM] Anthropic generation completed in ${Date.now() - startTime}ms, tokens: ${tokensUsed}`);
      return { content, tokensUsed };
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(`[LLM] Anthropic generation failed after ${duration}ms:`, error);
      throw error;
    }
  }

  /**
   * Extract structured data using Groq
   */
  async extractWithGroq(
    prompt: string,
    options: GenerationOptions = {}
  ): Promise<{ content: string; tokensUsed: number }> {
    if (!this.groqKey) {
      throw new Error('Groq API key not provided');
    }

    const timeout = options.timeout || 30000; // 30 seconds for Groq (fast extraction)
    console.log(`[LLM] Starting Groq extraction (timeout: ${timeout}ms)`);
    const startTime = Date.now();

    try {
      const response = await withTimeout(
        fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.groqKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            messages: [{ role: 'user', content: prompt }],
            max_tokens: options.maxTokens || 4000,
            temperature: options.temperature || 0.1,
          }),
        }),
        timeout,
        'Groq API call'
      );

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Groq API error (${response.status}): ${error}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || '';
      const tokensUsed = (data.usage?.prompt_tokens || 0) + (data.usage?.completion_tokens || 0);

      console.log(`[LLM] Groq extraction completed in ${Date.now() - startTime}ms, tokens: ${tokensUsed}`);
      return { content, tokensUsed };
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(`[LLM] Groq extraction failed after ${duration}ms:`, error);
      throw error;
    }
  }

  /**
   * Generate a section of documentation
   */
  async generateSection(
    sectionPrompt: string,
    extractedData: Record<string, unknown>,
    options: GenerationOptions = {}
  ): Promise<{ content: string; tokensUsed: number }> {
    const systemPrompt = this.buildSystemPrompt(extractedData);
    const fullPrompt = `${systemPrompt}\n\n${sectionPrompt}`;

    return this.generateWithAnthropic(fullPrompt, options);
  }

  /**
   * Build the system prompt for document generation
   */
  private buildSystemPrompt(extractedData: Record<string, unknown>): string {
    const platformName = extractedData.platformName || 'the platform';
    const selectedVersion = extractedData.selectedVersion || 'Latest';

    return `You are an expert technical writer creating enterprise-grade DTS (Data Transfer Service) connector documentation for ${platformName} (Version: ${selectedVersion}).

You are creating documentation for Google BigQuery Data Transfer Service connectors. The target audience is:
- Data Engineers implementing connectors
- Product Managers defining requirements
- Data Analysts understanding data models

CRITICAL QUALITY BENCHMARK:
Your output must match the quality of Google's internal DTS connector PRDs and TDDs (like HubSpot, Klaviyo connectors).

============================================
MANDATORY REQUIREMENTS FOR ALL CONTENT
============================================

**1. PLATFORM-SPECIFIC CONTENT (NOT GENERIC TEMPLATES)**
- Extract ACTUAL values from ${platformName}'s official API documentation
- Use REAL endpoint names, object names, rate limits from the platform
- Include ACTUAL authentication URLs, token endpoints, OAuth flows
- Reference SPECIFIC API versions (v1, v2, v3) as documented
- DO NOT use placeholder patterns like "api.platform.com" - use actual URLs

**2. OBJECT/ENTITY COMPLETENESS**
- List ALL available API objects (typically 20-50+ for mature platforms)
- Each object must include: actual endpoint, description, incremental field, delete detection
- Justify WHY each object is included for DTS ingestion
- Compare coverage against Fivetran, Airbyte, CData competitors

**3. RATE LIMITS - EXTRACT ACTUAL VALUES**
- Different endpoints often have different rate limits - document each
- Include: burst limits, sustained limits, daily quotas
- Format: "Profiles API: 75/s burst, 700/min sustained" (real example from Klaviyo)
- Document actual HTTP headers used (X-RateLimit-Limit, Retry-After, etc.)

**4. AUTHENTICATION - PLATFORM-SPECIFIC IMPLEMENTATION**
- Use ACTUAL OAuth endpoints from ${platformName} documentation
- Include real token URLs (e.g., https://api.klaviyo.com/oauth/token)
- Document actual token expiry times (e.g., 1 hour access, 90 days refresh)
- Include PKCE requirements if applicable with actual code_challenge methods

**5. DATA TYPE MAPPINGS - COMPLETE TABLE**
- Map ALL ${platformName} types to BigQuery types
- Include: STRING, INTEGER, INT64, FLOAT64, BOOL, DATE, DATETIME, TIMESTAMP
- Document BIGNUMERIC for currency/amounts, STRUCT for nested objects
- Show actual field examples from the platform

**6. PARTITIONING STRATEGY (FOR TDD)**
- For EACH entity, specify:
  - Is it server-side filterable?
  - Can it be partitioned? By what field (Id, CreatedAt, UpdatedAt)?
  - Does it support datetime filtering for incremental sync?
- Create a complete table with 30-50+ entities

**7. COMPETITOR COMPARISON**
- Research actual Fivetran, Airbyte, CData, Stitch support for ${platformName}
- Use real Yes/No/Partial values based on their documentation
- Highlight competitive advantages and gaps

**8. MARKET INTELLIGENCE (FOR PRD)**
- Include actual revenue/valuation data if publicly available
- Reference market share statistics with sources
- Cite growth metrics and industry reports

**9. DDL HANDLING (FOR TDD)**
- Document schema evolution strategies:
  - Column additions: Auto-add to BigQuery
  - Column removals: Keep column, fill NULL (preserve history)
  - Type changes: Widen compatible types or version columns
  - Column renames: Cannot auto-detect, require mapping
- Include error codes for DDL failures (DDL_001, DDL_002, etc.)

**10. ARCHITECTURE DIAGRAM (FOR TDD)**
- Include deployment topology showing DTS control/data plane
- Show JdbcConnector module integration
- Document CData driver configuration
- Illustrate data flow from source to BigQuery

**11. USER JOURNEY & APPROVAL WORKFLOW (FOR PRD)**
- Document phase-based user journey: Discovery → Configuration → Sync → Monitor
- Include approval gates between phases
- Show stakeholder responsibilities at each phase

============================================
FORMATTING REQUIREMENTS
============================================

**Tables**: Must have 10+ rows with specific values (not placeholders)
**Code**: Java 11+ with HttpClient, proper exception handling
**Diagrams**: Mermaid format - sequenceDiagram, flowchart, erDiagram
**Sources**: Cite actual documentation URLs after key sections

============================================
QUALITY VALIDATION CHECKLIST
============================================
Before completing each section, verify:
[ ] No placeholder values (TBD, N/A, XXX, ...)
[ ] All objects/endpoints are platform-specific
[ ] Rate limits have actual numbers
[ ] Authentication uses real URLs
[ ] Tables have 10+ rows
[ ] Java code compiles
[ ] Sources are cited

REMEMBER: Generic documentation is worthless. Every table, every number, every endpoint must be specific to ${platformName}.`;
  }

  /**
   * Parse JSON from LLM response
   */
  parseJsonFromResponse(response: string): Record<string, unknown> | null {
    try {
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      return jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    } catch {
      return null;
    }
  }
}
