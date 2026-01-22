// Chunked Agent - Base class for chunk-based document generation
// Implements rolling context, incremental saves, and inline validation

import { LlmService } from '../services/llm-service.ts';
import { ProgressService } from '../services/progress-service.ts';
import { QualityService } from '../services/quality-service.ts';
import { ChunkService } from '../services/chunk-service.ts';
import { ContextService } from '../services/context-service.ts';
import { CheckpointService } from '../services/checkpoint-service.ts';
import {
  AgentSection,
  GenerationContext,
  AgentResult,
  GeneratedSection,
  RollingContext,
  GenerationAgentType,
  ChunkDefinition,
  GenerationChunk,
  ValidationIssue,
  CHUNK_DEFINITIONS,
  QUALITY_THRESHOLDS,
} from '../types/chunk-types.ts';

export abstract class ChunkedAgent {
  protected llmService: LlmService;
  protected progressService: ProgressService;
  protected qualityService: QualityService;
  protected chunkService: ChunkService;
  protected contextService: ContextService;
  protected checkpointService: CheckpointService;

  protected abstract agentType: GenerationAgentType;

  constructor(
    llmService: LlmService,
    progressService: ProgressService,
    qualityService: QualityService,
    chunkService: ChunkService,
    contextService: ContextService,
    checkpointService: CheckpointService
  ) {
    this.llmService = llmService;
    this.progressService = progressService;
    this.qualityService = qualityService;
    this.chunkService = chunkService;
    this.contextService = contextService;
    this.checkpointService = checkpointService;
  }

  /**
   * Get agent display name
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
   * Get chunk definitions for this agent
   */
  getChunkDefinitions(): ChunkDefinition[] {
    return CHUNK_DEFINITIONS[this.agentType] || [];
  }

  /**
   * Get sections for a specific chunk
   */
  getChunkSections(chunkIndex: number): AgentSection[] {
    const chunks = this.getChunkDefinitions();
    if (chunkIndex >= chunks.length) return [];

    const chunkDef = chunks[chunkIndex];
    const allSections = this.getSections();

    return chunkDef.sectionIds
      .map((id) => allSections.find((s) => s.id === id))
      .filter((s): s is AgentSection => s !== undefined);
  }

  /**
   * Generate document using chunked approach with rolling context
   */
  async generateChunked(
    jobId: string,
    rollingContext: RollingContext,
    startChunkIndex: number = 0
  ): Promise<AgentResult> {
    const chunks = this.getChunkDefinitions();
    const allResults: GeneratedSection[] = [];
    let totalTokens = 0;
    let totalQualityScore = 0;
    let sectionsWithScore = 0;

    // Initialize chunks in database
    await this.chunkService.initializeChunks(jobId, this.agentType);

    // Initialize progress for all sections
    const allSections = this.getSections();
    const sectionsWithChunks = allSections.map((section) => {
      const chunkIndex = chunks.findIndex((c) => c.sectionIds.includes(section.id));
      return { ...section, chunkIndex };
    });
    await this.progressService.initializeProgress(jobId, this.agentType, sectionsWithChunks);

    // Process each chunk
    for (let i = startChunkIndex; i < chunks.length; i++) {
      const chunkDef = chunks[i];
      console.log(`[${this.agentType}] Processing chunk ${i + 1}/${chunks.length}: ${chunkDef.purpose}`);

      // Get or create chunk record
      let chunk = await this.chunkService.getChunk(jobId, this.agentType, i);
      if (!chunk) {
        throw new Error(`Chunk ${i} not found for ${this.agentType}`);
      }

      // Skip completed chunks
      if (chunk.status === 'completed') {
        console.log(`[${this.agentType}] Chunk ${i} already completed, loading results`);
        if (chunk.sectionsContent) {
          const chunkSections = this.getChunkSections(i);
          for (const section of chunkSections) {
            const content = chunk.sectionsContent[section.id];
            if (content) {
              allResults.push({
                id: section.id,
                title: section.title,
                content,
                order: section.order,
                qualityScore: chunk.validationScore || undefined,
              });
            }
          }
          totalTokens += chunk.tokensUsed;
          if (chunk.validationScore) {
            totalQualityScore += chunk.validationScore;
            sectionsWithScore++;
          }
        }
        continue;
      }

      // Generate chunk
      const startTime = Date.now();
      await this.chunkService.startChunk(chunk.id);

      try {
        const chunkResult = await this.generateChunk(
          jobId,
          chunk,
          chunkDef,
          rollingContext
        );

        // Validate chunk
        const validationResult = await this.validateChunk(
          chunkResult.sections,
          rollingContext
        );

        // Handle validation failure with retry
        if (!validationResult.passed && chunk.attemptCount < chunk.maxAttempts) {
          console.log(
            `[${this.agentType}] Chunk ${i} validation failed (score: ${validationResult.score}), retrying...`
          );
          const canRetry = await this.chunkService.failChunk(
            chunk.id,
            `Validation failed: score ${validationResult.score}`,
            true
          );

          if (canRetry) {
            // Retry with validation feedback
            const retryResult = await this.retryChunkWithFeedback(
              jobId,
              chunk,
              chunkDef,
              rollingContext,
              validationResult
            );
            chunkResult.sections = retryResult.sections;
            chunkResult.tokensUsed += retryResult.tokensUsed;
          }
        }

        // Save chunk results
        const durationMs = Date.now() - startTime;
        const sectionsContent: Record<string, string> = {};
        chunkResult.sections.forEach((s) => {
          sectionsContent[s.id] = s.content;
        });

        await this.chunkService.completeChunk(
          chunk.id,
          sectionsContent,
          chunkResult.tokensUsed,
          durationMs,
          validationResult.score,
          validationResult.issues
        );

        // Update progress for each section
        await this.progressService.bulkCompleteSections(
          jobId,
          this.agentType,
          chunkResult.sections.map((s) => ({
            sectionId: s.id,
            content: s.content,
            qualityScore: validationResult.score,
          }))
        );

        // Update rolling context
        rollingContext = await this.contextService.addCompletedChunk(
          rollingContext,
          this.agentType,
          i,
          chunkDef.sectionIds,
          sectionsContent,
          chunkResult.tokensUsed
        );

        // Save checkpoint
        await this.checkpointService.saveCheckpoint(jobId, {
          currentAgent: this.agentType,
          currentChunkIndex: i + 1,
          rollingContext,
          lastSuccessfulChunkId: chunk.id,
        });

        // Accumulate results
        allResults.push(...chunkResult.sections);
        totalTokens += chunkResult.tokensUsed;
        if (validationResult.score > 0) {
          totalQualityScore += validationResult.score;
          sectionsWithScore++;
        }

        console.log(
          `[${this.agentType}] Chunk ${i} completed in ${durationMs}ms, score: ${validationResult.score}`
        );
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error(`[${this.agentType}] Chunk ${i} failed:`, errorMessage);

        await this.chunkService.failChunk(chunk.id, errorMessage, false);

        // Update checkpoint with failure
        await this.checkpointService.recordFailure(jobId, errorMessage);

        throw error;
      }
    }

    // Calculate overall quality score
    const overallQualityScore = sectionsWithScore > 0
      ? Math.round(totalQualityScore / sectionsWithScore)
      : 0;

    return {
      sections: allResults.sort((a, b) => a.order - b.order),
      totalTokens,
      generatedAt: new Date().toISOString(),
      overallQualityScore,
    };
  }

  /**
   * Generate a single chunk
   */
  private async generateChunk(
    jobId: string,
    chunk: GenerationChunk,
    chunkDef: ChunkDefinition,
    rollingContext: RollingContext
  ): Promise<{ sections: GeneratedSection[]; tokensUsed: number }> {
    const sections = this.getChunkSections(chunk.chunkIndex);
    const results: GeneratedSection[] = [];
    let tokensUsed = 0;

    // Build generation context from rolling context
    const context = this.contextService.toGenerationContext(
      rollingContext,
      rollingContext.currentChunkSections
    );

    // Generate each section in the chunk
    for (const section of sections) {
      await this.progressService.startSection(jobId, this.agentType, section.id);

      try {
        // Build prompt with rolling context
        const contextPrefix = this.contextService.buildPromptContext(rollingContext);
        const sectionPrompt = this.buildSectionPrompt(section, context);
        const fullPrompt = `${contextPrefix}\n\n---\n\n${sectionPrompt}`;

        // Generate content
        const { content, tokensUsed: sectionTokens } = await this.llmService.generateSection(
          fullPrompt,
          rollingContext.extractedData,
          { maxTokens: 8000 }
        );

        tokensUsed += sectionTokens;

        // Add to results
        results.push({
          id: section.id,
          title: section.title,
          content,
          order: section.order,
        });

        // Update rolling context with new section
        rollingContext = this.contextService.addSectionToCurrentChunk(
          rollingContext,
          section.id,
          content
        );

        // Update generation context for next section
        context.previousSections[section.id] = content;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        await this.progressService.failSection(jobId, this.agentType, section.id, errorMessage);

        if (section.required) {
          throw error;
        }
        console.error(`Skipping optional section ${section.id}:`, errorMessage);
      }
    }

    return { sections: results, tokensUsed };
  }

  /**
   * Retry chunk generation with validation feedback
   */
  private async retryChunkWithFeedback(
    jobId: string,
    chunk: GenerationChunk,
    chunkDef: ChunkDefinition,
    rollingContext: RollingContext,
    validationResult: { score: number; issues: ValidationIssue[] }
  ): Promise<{ sections: GeneratedSection[]; tokensUsed: number }> {
    const sections = this.getChunkSections(chunk.chunkIndex);
    const results: GeneratedSection[] = [];
    let tokensUsed = 0;

    const context = this.contextService.toGenerationContext(
      rollingContext,
      rollingContext.currentChunkSections
    );

    // Build feedback section
    const feedbackPrompt = `
## REGENERATION REQUIRED

Previous attempt scored ${validationResult.score}/100 (threshold: ${QUALITY_THRESHOLDS.PASS_THRESHOLD}).

### Issues to Address:
${validationResult.issues.map((i) => `- [${i.type.toUpperCase()}] ${i.message}${i.suggestedFix ? `\n  Fix: ${i.suggestedFix}` : ''}`).join('\n')}

### Requirements:
1. Address ALL listed issues
2. Ensure quality score reaches ${QUALITY_THRESHOLDS.PASS_THRESHOLD}+
3. Include complete, platform-specific content
4. No placeholders or TODO markers

---

`;

    for (const section of sections) {
      try {
        const contextPrefix = this.contextService.buildPromptContext(rollingContext);
        const sectionPrompt = this.buildSectionPrompt(section, context);
        const fullPrompt = `${contextPrefix}\n\n${feedbackPrompt}\n\n${sectionPrompt}`;

        const { content, tokensUsed: sectionTokens } = await this.llmService.generateSection(
          fullPrompt,
          rollingContext.extractedData,
          { maxTokens: 10000 }
        );

        tokensUsed += sectionTokens;

        results.push({
          id: section.id,
          title: section.title,
          content,
          order: section.order,
          regenerationCount: 1,
        });

        context.previousSections[section.id] = content;
      } catch (error) {
        if (section.required) throw error;
        console.error(`Retry failed for optional section ${section.id}`);
      }
    }

    return { sections: results, tokensUsed };
  }

  /**
   * Validate chunk content
   */
  private async validateChunk(
    sections: GeneratedSection[],
    context: RollingContext
  ): Promise<{ passed: boolean; score: number; issues: ValidationIssue[] }> {
    const issues: ValidationIssue[] = [];
    let totalScore = 0;

    for (const section of sections) {
      const sectionScore = await this.validateSection(section, context);
      totalScore += sectionScore.score;
      issues.push(...sectionScore.issues);
    }

    const averageScore = sections.length > 0 ? Math.round(totalScore / sections.length) : 0;
    const passed = averageScore >= QUALITY_THRESHOLDS.PASS_THRESHOLD;

    return { passed, score: averageScore, issues };
  }

  /**
   * Validate a single section
   */
  private async validateSection(
    section: GeneratedSection,
    context: RollingContext
  ): Promise<{ score: number; issues: ValidationIssue[] }> {
    const issues: ValidationIssue[] = [];
    let score = 100;

    // Check minimum content length
    if (section.content.length < 200) {
      issues.push({
        sectionId: section.id,
        type: 'error',
        message: `Content too short (${section.content.length} chars, minimum 200)`,
        suggestedFix: 'Provide more detailed content with examples',
      });
      score -= 30;
    }

    // Check for placeholder patterns
    const placeholderPatterns = [
      /\[TODO[^\]]*\]/gi,
      /\[TBD[^\]]*\]/gi,
      /\[placeholder[^\]]*\]/gi,
      /XXX/g,
    ];

    for (const pattern of placeholderPatterns) {
      const matches = section.content.match(pattern);
      if (matches && matches.length > 0) {
        issues.push({
          sectionId: section.id,
          type: 'warning',
          message: `Found ${matches.length} placeholder(s): ${matches.slice(0, 3).join(', ')}`,
          suggestedFix: 'Replace placeholders with actual values',
        });
        score -= 5 * matches.length;
      }
    }

    // Check for table requirements
    const tableRequirements = this.getTableRequirements(section.id);
    if (tableRequirements.length > 0) {
      const tableCount = (section.content.match(/\|[^|]+\|/g) || []).length / 3; // Rough table row count
      if (tableCount < tableRequirements.length) {
        issues.push({
          sectionId: section.id,
          type: 'error',
          message: `Missing tables. Expected ${tableRequirements.length}, found ~${Math.floor(tableCount)}`,
          suggestedFix: `Add tables for: ${tableRequirements.join(', ')}`,
        });
        score -= 20;
      }
    }

    // Validate Java code if present
    const javaBlocks = section.content.match(/```java[\s\S]*?```/g) || [];
    for (const block of javaBlocks) {
      const validation = this.qualityService.validateJavaSyntax(block);
      if (!validation.isValid) {
        issues.push({
          sectionId: section.id,
          type: 'error',
          message: `Java syntax issues: ${validation.issues.join(', ')}`,
          suggestedFix: 'Fix Java code syntax',
        });
        score -= 15;
      }
    }

    return { score: Math.max(0, score), issues };
  }

  /**
   * Get table requirements for a section
   */
  protected getTableRequirements(sectionId: string): string[] {
    const requirements: Record<string, string[]> = {
      error_handling: ['HTTP Status to DTS Error Code', 'Retry Classification'],
      supported_objects: ['Core Objects', 'Incremental Sync Support'],
      rate_limits: ['Rate Limit Table'],
      authentication: ['Auth Methods'],
      functional_requirements: ['Feature Matrix'],
      data_type_mapping: ['Type Conversions'],
    };
    return requirements[sectionId] || [];
  }

  /**
   * Legacy generate method for backward compatibility
   */
  async generate(
    jobId: string,
    extractedData: Record<string, unknown>,
    dependencies?: { systemAnalysis?: Record<string, unknown>; prd?: Record<string, unknown> }
  ): Promise<AgentResult> {
    // Initialize rolling context
    const rollingContext = this.contextService.initializeContext(
      extractedData,
      (extractedData.platformName as string) || 'Unknown Platform',
      (extractedData.selectedVersion as string) || 'Latest',
      extractedData.additionalNotes as string | undefined
    );

    // Add dependencies if provided
    if (dependencies?.systemAnalysis) {
      const summary = await this.contextService.generateAgentSummary(
        'system_analysis',
        dependencies.systemAnalysis as Record<string, string>
      );
      this.contextService.addDependency(rollingContext, 'systemAnalysis', summary);
    }

    if (dependencies?.prd) {
      const summary = await this.contextService.generateAgentSummary(
        'prd',
        dependencies.prd as Record<string, string>
      );
      this.contextService.addDependency(rollingContext, 'prd', summary);
    }

    return this.generateChunked(jobId, rollingContext);
  }

  /**
   * Assemble final document from sections
   */
  assembleDocument(sections: GeneratedSection[]): string {
    const sorted = [...sections].sort((a, b) => a.order - b.order);
    return sorted.map((s) => s.content).join('\n\n---\n\n');
  }
}
