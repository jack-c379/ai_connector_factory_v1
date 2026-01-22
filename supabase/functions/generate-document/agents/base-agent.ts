// Base Agent - Abstract class for document generation agents
// Enhanced with quality validation, auto-regeneration, and custom prompt support

import { LlmService } from '../services/llm-service.ts';
import { ProgressService } from '../services/progress-service.ts';
import { QualityService } from '../services/quality-service.ts';
import { PromptConfigService, PromptConfig, AppliedPrompt } from '../services/prompt-config-service.ts';

// Quality thresholds (strict: 80+)
export const QUALITY_THRESHOLDS = {
  PASS_THRESHOLD: 80,
  WARNING_THRESHOLD: 70,
  MAX_REGENERATION_ATTEMPTS: 2,
};

export interface AgentSection {
  id: string;
  title: string;
  order: number;
  required: boolean;
}

export interface GenerationContext {
  extractedData: Record<string, unknown>;
  platformName: string;
  selectedVersion: string;
  additionalNotes?: string;
  previousSections: Record<string, string>;
  dependencies?: {
    systemAnalysis?: Record<string, unknown>;
    prd?: Record<string, unknown>;
  };
}

export interface AgentResult {
  sections: Array<{
    id: string;
    title: string;
    content: string;
    order: number;
    qualityScore?: number;
    regenerationCount?: number;
  }>;
  totalTokens: number;
  generatedAt: string;
  overallQualityScore?: number;
}

export interface SectionValidationResult {
  sectionId: string;
  isValid: boolean;
  qualityScore: number;
  issues: Array<{
    type: 'error' | 'warning' | 'info';
    message: string;
    suggestedFix?: string;
  }>;
  shouldRegenerate: boolean;
}

export abstract class BaseAgent {
  protected llmService: LlmService;
  protected progressService: ProgressService;
  protected qualityService: QualityService;
  protected promptConfigService?: PromptConfigService;
  protected customPromptConfigId?: string;
  protected abstract agentType: 'system_analysis' | 'prd' | 'tdd' | 'rud' | 'verification';
  protected enableQualityValidation: boolean = true;

  constructor(
    llmService: LlmService,
    progressService: ProgressService,
    qualityService?: QualityService,
    promptConfigService?: PromptConfigService,
    customPromptConfigId?: string
  ) {
    this.llmService = llmService;
    this.progressService = progressService;
    this.qualityService = qualityService || new QualityService();
    this.promptConfigService = promptConfigService;
    this.customPromptConfigId = customPromptConfigId;
  }

  /**
   * Set prompt config service for custom prompts
   */
  setPromptConfigService(service: PromptConfigService, configId?: string): void {
    this.promptConfigService = service;
    this.customPromptConfigId = configId;
  }

  /**
   * Get the final prompt with custom config applied
   */
  protected async getFinalPrompt(
    section: AgentSection,
    context: GenerationContext
  ): Promise<AppliedPrompt> {
    // Build the default prompt
    const defaultPrompt = this.buildSectionPrompt(section, context);

    // If no prompt config service, return default
    if (!this.promptConfigService) {
      return { prompt: defaultPrompt };
    }

    // Try to get custom config for this section
    const config = await this.promptConfigService.getConfigForSection(
      this.agentType,
      section.id,
      this.customPromptConfigId
    );

    // Apply config and return
    return this.promptConfigService.applyConfig(defaultPrompt, config);
  }

  /**
   * Get agent name for display
   */
  abstract get agentName(): string;

  /**
   * Get all sections for this agent
   */
  abstract getSections(): AgentSection[];

  /**
   * Build prompt for a specific section
   */
  abstract buildSectionPrompt(section: AgentSection, context: GenerationContext): string;

  /**
   * Generate all sections for this agent
   */
  async generate(
    jobId: string,
    extractedData: Record<string, unknown>,
    dependencies?: GenerationContext['dependencies']
  ): Promise<AgentResult> {
    const sections = this.getSections();
    const results: AgentResult['sections'] = [];
    let totalTokens = 0;

    const context: GenerationContext = {
      extractedData,
      platformName: (extractedData.platformName as string) || 'Unknown Platform',
      selectedVersion: (extractedData.selectedVersion as string) || 'Latest',
      additionalNotes: extractedData.additionalNotes as string | undefined,
      previousSections: {},
      dependencies,
    };

    // Initialize progress records
    await this.progressService.initializeProgress(
      jobId,
      this.agentType,
      sections.map(s => ({ id: s.id, title: s.title, order: s.order }))
    );

    // Generate each section sequentially
    for (const section of sections) {
      try {
        // Mark section as in progress
        await this.progressService.startSection(jobId, this.agentType, section.id);

        // Build the prompt with custom config applied
        const { prompt, llmParameters } = await this.getFinalPrompt(section, context);

        // Generate content with optional custom LLM parameters
        const { content, tokensUsed } = await this.llmService.generateSection(
          prompt,
          extractedData,
          {
            maxTokens: llmParameters?.max_tokens || 8000,
            temperature: llmParameters?.temperature,
            topP: llmParameters?.top_p,
          }
        );

        totalTokens += tokensUsed;

        // Store in results and context for next sections
        results.push({
          id: section.id,
          title: section.title,
          content,
          order: section.order,
        });
        context.previousSections[section.id] = content;

        // Mark section as completed
        await this.progressService.completeSection(
          jobId,
          this.agentType,
          section.id,
          content,
          tokensUsed
        );

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';

        // Mark section as failed
        await this.progressService.failSection(
          jobId,
          this.agentType,
          section.id,
          errorMessage
        );

        // If section is required, throw error
        if (section.required) {
          throw new Error(`Failed to generate required section ${section.title}: ${errorMessage}`);
        }

        // Otherwise, continue with next section
        console.error(`Skipping optional section ${section.id}:`, errorMessage);
      }
    }

    return {
      sections: results,
      totalTokens,
      generatedAt: new Date().toISOString(),
    };
  }

  /**
   * Assemble final document from sections
   */
  assembleDocument(sections: AgentResult['sections']): string {
    const sortedSections = [...sections].sort((a, b) => a.order - b.order);
    return sortedSections.map(s => s.content).join('\n\n---\n\n');
  }

  /**
   * Generate a single section by index (for chunked generation)
   * Returns partial result that can be merged with existing sections
   */
  async generateSingleSection(
    jobId: string,
    sectionIndex: number,
    extractedData: Record<string, unknown>,
    existingSections: AgentResult['sections'] = [],
    dependencies?: GenerationContext['dependencies']
  ): Promise<{ section: AgentResult['sections'][0]; tokensUsed: number; isLastSection: boolean }> {
    const sections = this.getSections();

    if (sectionIndex < 0 || sectionIndex >= sections.length) {
      throw new Error(`Invalid section index ${sectionIndex}. Valid range: 0-${sections.length - 1}`);
    }

    const section = sections[sectionIndex];
    const isLastSection = sectionIndex === sections.length - 1;

    // Build context with existing sections
    const previousSections: Record<string, string> = {};
    for (const existing of existingSections) {
      previousSections[existing.id] = existing.content;
    }

    const context: GenerationContext = {
      extractedData,
      platformName: (extractedData.platformName as string) || 'Unknown Platform',
      selectedVersion: (extractedData.selectedVersion as string) || 'Latest',
      additionalNotes: extractedData.additionalNotes as string | undefined,
      previousSections,
      dependencies,
    };

    // Initialize progress if this is the first section
    if (sectionIndex === 0) {
      await this.progressService.initializeProgress(
        jobId,
        this.agentType,
        sections.map(s => ({ id: s.id, title: s.title, order: s.order }))
      );
    }

    // Mark section as in progress (with error handling for missing records)
    try {
      await this.progressService.startSection(jobId, this.agentType, section.id);
    } catch (e) {
      console.warn(`[SingleSection] Could not start section progress tracking: ${e}`);
    }

    try {
      // Build and execute prompt with custom config applied
      console.log(`[SingleSection] Generating ${this.agentType} section ${sectionIndex}: ${section.title}`);
      const { prompt, llmParameters } = await this.getFinalPrompt(section, context);

      const { content, tokensUsed } = await this.llmService.generateSection(
        prompt,
        extractedData,
        {
          maxTokens: llmParameters?.max_tokens || 4000,
          timeout: 120000, // 120 second timeout per section (edge function limit is 150s)
          temperature: llmParameters?.temperature,
          topP: llmParameters?.top_p,
        }
      );

      // Mark as completed (with error handling)
      try {
        await this.progressService.completeSection(
          jobId,
          this.agentType,
          section.id,
          content,
          tokensUsed
        );
      } catch (e) {
        console.warn(`[SingleSection] Could not complete section progress tracking: ${e}`);
      }

      console.log(`[SingleSection] Completed ${section.title} with ${tokensUsed} tokens`);

      return {
        section: {
          id: section.id,
          title: section.title,
          content,
          order: section.order,
        },
        tokensUsed,
        isLastSection,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      try {
        await this.progressService.failSection(jobId, this.agentType, section.id, errorMessage);
      } catch (e) {
        console.warn(`[SingleSection] Could not fail section progress tracking: ${e}`);
      }
      throw new Error(`Failed to generate section ${section.title}: ${errorMessage}`);
    }
  }

  /**
   * Get total number of sections
   */
  getSectionCount(): number {
    return this.getSections().length;
  }

  /**
   * Validate a generated section against quality standards
   * Returns validation result with score and issues
   */
  async validateSection(
    sectionId: string,
    content: string,
    context: GenerationContext
  ): Promise<SectionValidationResult> {
    const issues: SectionValidationResult['issues'] = [];
    let qualityScore = 100;

    // Check for minimum content length
    if (content.length < 200) {
      issues.push({
        type: 'error',
        message: `Section content too short (${content.length} chars, minimum 200)`,
        suggestedFix: 'Provide more detailed content with examples and explanations',
      });
      qualityScore -= 30;
    }

    // Check for placeholder values
    const placeholderPatterns = [
      /\[.*?\]/g,           // [placeholder]
      /TODO/gi,             // TODO markers
      /TBD/gi,              // TBD markers
      /XXX/gi,              // XXX markers
      /\.\.\./g,            // Ellipsis indicating incomplete content
      /placeholder/gi,      // Explicit placeholder word
    ];

    for (const pattern of placeholderPatterns) {
      const matches = content.match(pattern);
      if (matches && matches.length > 2) {
        issues.push({
          type: 'warning',
          message: `Found ${matches.length} placeholder patterns: ${matches.slice(0, 3).join(', ')}`,
          suggestedFix: 'Replace placeholders with actual platform-specific values',
        });
        qualityScore -= 5 * Math.min(matches.length, 5);
      }
    }

    // Check for required tables in specific sections
    const tableRequirements = this.getTableRequirementsForSection(sectionId);
    if (tableRequirements.length > 0) {
      const tableCount = (content.match(/\|[\s\S]*?\|/g) || []).length;
      if (tableCount < tableRequirements.length) {
        issues.push({
          type: 'error',
          message: `Missing required tables. Expected ${tableRequirements.length}, found approximately ${Math.floor(tableCount / 3)}`,
          suggestedFix: `Add tables for: ${tableRequirements.join(', ')}`,
        });
        qualityScore -= 20;
      }
    }

    // Validate Java code blocks if present
    const javaCodeBlocks = content.match(/```java[\s\S]*?```/g) || [];
    for (const codeBlock of javaCodeBlocks) {
      const syntaxResult = this.qualityService.validateJavaSyntax(codeBlock);
      if (!syntaxResult.isValid) {
        issues.push({
          type: 'error',
          message: `Java syntax issues: ${syntaxResult.issues.join(', ')}`,
          suggestedFix: 'Fix Java code syntax errors',
        });
        qualityScore -= 15;
      }
    }

    // Ensure score doesn't go below 0
    qualityScore = Math.max(0, qualityScore);

    const shouldRegenerate = qualityScore < QUALITY_THRESHOLDS.PASS_THRESHOLD;

    return {
      sectionId,
      isValid: !shouldRegenerate,
      qualityScore,
      issues,
      shouldRegenerate,
    };
  }

  /**
   * Regenerate a section with feedback from validation
   */
  async regenerateSection(
    section: AgentSection,
    context: GenerationContext,
    validationResult: SectionValidationResult,
    attemptNumber: number
  ): Promise<{ content: string; tokensUsed: number }> {
    // Build enhanced prompt with feedback
    const originalPrompt = this.buildSectionPrompt(section, context);

    const feedbackSection = `
## REGENERATION INSTRUCTIONS (Attempt ${attemptNumber}/${QUALITY_THRESHOLDS.MAX_REGENERATION_ATTEMPTS})

The previous generation scored ${validationResult.qualityScore}/100 (threshold: ${QUALITY_THRESHOLDS.PASS_THRESHOLD}).

### Issues to Address:
${validationResult.issues.map(i => `- [${i.type.toUpperCase()}] ${i.message}${i.suggestedFix ? `\n  Fix: ${i.suggestedFix}` : ''}`).join('\n')}

### Requirements for This Attempt:
1. Address ALL listed issues
2. Ensure quality score reaches ${QUALITY_THRESHOLDS.PASS_THRESHOLD}+
3. Include complete, platform-specific content
4. No placeholders or TODO markers
5. All tables must have actual data
6. Java code must be syntactically correct

---

`;

    const enhancedPrompt = feedbackSection + originalPrompt;

    // Generate with enhanced prompt
    const { content, tokensUsed } = await this.llmService.generateSection(
      enhancedPrompt,
      context.extractedData,
      { maxTokens: 10000 } // Slightly more tokens for regeneration
    );

    return { content, tokensUsed };
  }

  /**
   * Get required tables for a specific section
   */
  protected getTableRequirementsForSection(sectionId: string): string[] {
    const tableRequirements: Record<string, string[]> = {
      // TDD sections
      'error_handling': ['HTTP Status to DTS Error Code', 'Retry Classification'],
      'supported_objects': ['Core Objects', 'Competitor Comparison', 'Incremental Sync Support'],
      'rate_limits': ['Rate Limit Table', 'Endpoint-specific Limits'],
      'authentication': ['Auth Methods Comparison', 'Token Lifecycle'],
      // NEW: Critical TDD sections (matching HubSpot/Klaviyo TDDs)
      'partitioning_strategy': ['Entity Partitioning Matrix', 'Incremental Sync Strategy', 'BigQuery Mapping'],
      'open_questions': ['Open Questions Table', 'Technical Decisions', 'Success Criteria'],

      // PRD sections
      'functional_requirements': ['Feature Matrix', 'Priority Table'],
      'data_mapping': ['Field Mapping Table', 'Data Type Conversions'],
      'user_stories': ['User Journeys by Phase', 'Acceptance Criteria'],
      'success_metrics': ['Success Metrics Overview', 'Monitoring Approach'],
      'executive_summary': ['Documentation Links', 'Key Personas', 'Success Criteria'],

      // System Analysis sections
      'api_overview': ['Endpoint Summary', 'HTTP Methods'],
      'data_models': ['Entity Relationships', 'Field Definitions'],
    };

    return tableRequirements[sectionId] || [];
  }

  /**
   * Generate with quality validation and auto-regeneration
   */
  async generateWithValidation(
    jobId: string,
    extractedData: Record<string, unknown>,
    dependencies?: GenerationContext['dependencies']
  ): Promise<AgentResult> {
    const sections = this.getSections();
    const results: AgentResult['sections'] = [];
    let totalTokens = 0;
    let totalQualityScore = 0;

    const context: GenerationContext = {
      extractedData,
      platformName: (extractedData.platformName as string) || 'Unknown Platform',
      selectedVersion: (extractedData.selectedVersion as string) || 'Latest',
      additionalNotes: extractedData.additionalNotes as string | undefined,
      previousSections: {},
      dependencies,
    };

    // Initialize progress records
    await this.progressService.initializeProgress(
      jobId,
      this.agentType,
      sections.map(s => ({ id: s.id, title: s.title, order: s.order }))
    );

    // Generate each section with validation
    for (const section of sections) {
      try {
        await this.progressService.startSection(jobId, this.agentType, section.id);

        let content: string;
        let tokensUsed: number;
        let qualityScore: number = 0;
        let regenerationCount = 0;
        let validationResult: SectionValidationResult;

        // Initial generation with custom config applied
        const { prompt, llmParameters } = await this.getFinalPrompt(section, context);
        const initialResult = await this.llmService.generateSection(
          prompt,
          extractedData,
          {
            maxTokens: llmParameters?.max_tokens || 8000,
            temperature: llmParameters?.temperature,
            topP: llmParameters?.top_p,
          }
        );
        content = initialResult.content;
        tokensUsed = initialResult.tokensUsed;

        // Validate if quality validation is enabled
        if (this.enableQualityValidation) {
          validationResult = await this.validateSection(section.id, content, context);
          qualityScore = validationResult.qualityScore;

          // Auto-regenerate if below threshold
          while (
            validationResult.shouldRegenerate &&
            regenerationCount < QUALITY_THRESHOLDS.MAX_REGENERATION_ATTEMPTS
          ) {
            regenerationCount++;
            console.log(
              `Regenerating ${section.id} (attempt ${regenerationCount}): score ${qualityScore} < ${QUALITY_THRESHOLDS.PASS_THRESHOLD}`
            );

            const regenResult = await this.regenerateSection(
              section,
              context,
              validationResult,
              regenerationCount
            );
            content = regenResult.content;
            tokensUsed += regenResult.tokensUsed;

            // Re-validate
            validationResult = await this.validateSection(section.id, content, context);
            qualityScore = validationResult.qualityScore;
          }

          if (qualityScore < QUALITY_THRESHOLDS.PASS_THRESHOLD) {
            console.warn(
              `Section ${section.id} still below threshold after ${regenerationCount} attempts: ${qualityScore}`
            );
          }
        }

        totalTokens += tokensUsed;
        totalQualityScore += qualityScore;

        // Store results
        results.push({
          id: section.id,
          title: section.title,
          content,
          order: section.order,
          qualityScore,
          regenerationCount,
        });
        context.previousSections[section.id] = content;

        await this.progressService.completeSection(
          jobId,
          this.agentType,
          section.id,
          content,
          tokensUsed
        );

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        await this.progressService.failSection(jobId, this.agentType, section.id, errorMessage);

        if (section.required) {
          throw new Error(`Failed to generate required section ${section.title}: ${errorMessage}`);
        }
        console.error(`Skipping optional section ${section.id}:`, errorMessage);
      }
    }

    const overallQualityScore = results.length > 0
      ? Math.round(totalQualityScore / results.length)
      : 0;

    return {
      sections: results,
      totalTokens,
      generatedAt: new Date().toISOString(),
      overallQualityScore,
    };
  }
}
