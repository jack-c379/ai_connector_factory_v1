// Orchestrator - Coordinates chunked document generation flow
// Manages agent sequencing, checkpoints, and verification

import { SupabaseClient } from 'npm:@supabase/supabase-js@2.47.12';

import { LlmService } from './services/llm-service.ts';
import { JobService } from './services/job-service.ts';
import { ProgressService } from './services/progress-service.ts';
import { QualityService } from './services/quality-service.ts';
import { ChunkService } from './services/chunk-service.ts';
import { ContextService } from './services/context-service.ts';
import { CheckpointService } from './services/checkpoint-service.ts';

import { SystemAnalysisAgent } from './agents/system-analysis-agent.ts';
import { PrdAgent } from './agents/prd-agent.ts';
import { TddAgent } from './agents/tdd-agent.ts';
import { RudAgent } from './agents/rud-agent.ts';
import { VerificationAgent } from './agents/verification-agent.ts';

import {
  GenerationAgentType,
  RollingContext,
  DocumentSummary,
  AgentResult,
  getTotalChunks,
  QUALITY_THRESHOLDS,
} from './types/chunk-types.ts';

export interface OrchestratorOptions {
  enableVerification?: boolean;
  enableQualityValidation?: boolean;
  platformName?: string;
  selectedVersion?: string;
  additionalNotes?: string;
}

export interface OrchestratorResult {
  success: boolean;
  jobId: string;
  results: Record<GenerationAgentType, AgentResult>;
  verificationResult?: unknown;
  qualityScore: number;
  totalTokens: number;
  durationMs: number;
  chunksCompleted: number;
  chunksTotal: number;
}

export class Orchestrator {
  private supabase: SupabaseClient;
  private llmService: LlmService;
  private jobService: JobService;
  private progressService: ProgressService;
  private qualityService: QualityService;
  private chunkService: ChunkService;
  private contextService: ContextService;
  private checkpointService: CheckpointService;

  constructor(
    supabase: SupabaseClient,
    apiKeys: { anthropic: string; groq: string }
  ) {
    this.supabase = supabase;
    this.llmService = new LlmService({
      anthropicKey: apiKeys.anthropic,
      groqKey: apiKeys.groq,
    });
    this.jobService = new JobService(supabase);
    this.progressService = new ProgressService(supabase);
    this.qualityService = new QualityService();
    this.chunkService = new ChunkService(supabase);
    this.contextService = new ContextService(this.llmService);
    this.checkpointService = new CheckpointService(supabase);
  }

  /**
   * Start or resume document generation for a job
   */
  async run(
    jobId: string,
    documentTypes: GenerationAgentType[],
    extractedData: Record<string, unknown>,
    options: OrchestratorOptions = {}
  ): Promise<OrchestratorResult> {
    const startTime = Date.now();
    const enableVerification = options.enableVerification !== false;

    try {
      // Check for existing checkpoint
      const resumeInfo = await this.checkpointService.canResume(jobId);

      if (resumeInfo.canResume && resumeInfo.checkpoint) {
        console.log(`Resuming job ${jobId} from checkpoint`);
        return this.resumeFromCheckpoint(
          jobId,
          documentTypes,
          extractedData,
          resumeInfo.checkpoint.rollingContext,
          resumeInfo.checkpoint.currentAgent as GenerationAgentType,
          resumeInfo.checkpoint.currentChunkIndex,
          resumeInfo.checkpoint.completedAgents,
          resumeInfo.checkpoint.agentSummaries,
          options,
          startTime
        );
      }

      // Fresh start
      console.log(`Starting fresh job ${jobId}`);
      return this.startFresh(jobId, documentTypes, extractedData, options, startTime);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`Orchestrator error for job ${jobId}:`, errorMessage);

      // Record failure in checkpoint for potential retry
      await this.checkpointService.recordFailure(jobId, errorMessage);

      throw error;
    }
  }

  /**
   * Start fresh generation
   */
  private async startFresh(
    jobId: string,
    documentTypes: GenerationAgentType[],
    extractedData: Record<string, unknown>,
    options: OrchestratorOptions,
    startTime: number
  ): Promise<OrchestratorResult> {
    // Update job with chunk tracking info
    const totalChunks = getTotalChunks(documentTypes);
    const { error: updateError } = await this.supabase
      .from('jobs')
      .update({
        status: 'processing',
        generation_mode: 'chunked',
        total_chunks: totalChunks,
        completed_chunks: 0,
        current_agent: documentTypes[0],
      })
      .eq('id', jobId);

    if (updateError) {
      throw new Error(`Failed to update job status: ${updateError.message}`);
    }

    // Initialize rolling context
    const rollingContext = this.contextService.initializeContext(
      extractedData,
      options.platformName || (extractedData.platformName as string) || 'Unknown Platform',
      options.selectedVersion || (extractedData.selectedVersion as string) || 'Latest',
      options.additionalNotes
    );

    // Create initial checkpoint
    await this.checkpointService.saveCheckpoint(jobId, {
      currentAgent: documentTypes[0],
      currentChunkIndex: 0,
      rollingContext,
      completedAgents: [],
      agentSummaries: {} as Record<GenerationAgentType, DocumentSummary>,
    });

    return this.executeAgents(
      jobId,
      documentTypes,
      extractedData,
      rollingContext,
      documentTypes[0],
      0,
      [],
      {} as Record<GenerationAgentType, DocumentSummary>,
      options,
      startTime
    );
  }

  /**
   * Resume from checkpoint
   */
  private async resumeFromCheckpoint(
    jobId: string,
    documentTypes: GenerationAgentType[],
    extractedData: Record<string, unknown>,
    rollingContext: RollingContext,
    currentAgent: GenerationAgentType,
    currentChunkIndex: number,
    completedAgents: GenerationAgentType[],
    agentSummaries: Record<GenerationAgentType, DocumentSummary>,
    options: OrchestratorOptions,
    startTime: number
  ): Promise<OrchestratorResult> {
    await this.checkpointService.clearFailure(jobId);

    const { error: updateError } = await this.supabase
      .from('jobs')
      .update({
        status: 'processing',
        current_agent: currentAgent,
      })
      .eq('id', jobId);

    if (updateError) {
      throw new Error(`Failed to update job status on resume: ${updateError.message}`);
    }

    return this.executeAgents(
      jobId,
      documentTypes,
      extractedData,
      rollingContext,
      currentAgent,
      currentChunkIndex,
      completedAgents,
      agentSummaries,
      options,
      startTime
    );
  }

  /**
   * Execute agents in sequence
   */
  private async executeAgents(
    jobId: string,
    documentTypes: GenerationAgentType[],
    extractedData: Record<string, unknown>,
    rollingContext: RollingContext,
    startAgent: GenerationAgentType,
    startChunkIndex: number,
    completedAgents: GenerationAgentType[],
    agentSummaries: Record<GenerationAgentType, DocumentSummary>,
    options: OrchestratorOptions,
    startTime: number
  ): Promise<OrchestratorResult> {
    const results: Record<string, AgentResult> = {};
    let totalTokens = 0;
    let totalQualityScore = 0;
    let agentCount = 0;

    const startIndex = documentTypes.indexOf(startAgent);
    const agentsToRun = documentTypes.slice(startIndex);

    for (let i = 0; i < agentsToRun.length; i++) {
      const agentType = agentsToRun[i];
      const isFirst = i === 0;

      // Skip already completed agents
      if (completedAgents.includes(agentType)) {
        console.log(`Agent ${agentType} already completed, skipping`);
        // Load results from database
        const existingResult = await this.loadAgentResults(jobId, agentType);
        if (existingResult) {
          results[agentType] = existingResult;
          totalTokens += existingResult.totalTokens;
          if (existingResult.overallQualityScore) {
            totalQualityScore += existingResult.overallQualityScore;
            agentCount++;
          }
        }
        continue;
      }

      console.log(`Running ${agentType} agent...`);

      // Update job's current agent
      await this.supabase
        .from('jobs')
        .update({ current_agent: agentType })
        .eq('id', jobId);

      // Create agent instance
      const agent = this.createAgent(agentType);

      // Determine chunk to start from
      const chunkIndex = isFirst ? startChunkIndex : 0;

      // Add dependencies to context
      if (agentType === 'prd' && results.system_analysis) {
        const summary = await this.contextService.generateAgentSummary(
          'system_analysis',
          this.resultToSections(results.system_analysis)
        );
        rollingContext = this.contextService.addDependency(rollingContext, 'systemAnalysis', summary);
      }

      if (agentType === 'tdd' || agentType === 'rud') {
        if (results.system_analysis) {
          const summary = await this.contextService.generateAgentSummary(
            'system_analysis',
            this.resultToSections(results.system_analysis)
          );
          rollingContext = this.contextService.addDependency(rollingContext, 'systemAnalysis', summary);
        }
        if (results.prd) {
          const summary = await this.contextService.generateAgentSummary(
            'prd',
            this.resultToSections(results.prd)
          );
          rollingContext = this.contextService.addDependency(rollingContext, 'prd', summary);
        }
        if (agentType === 'rud' && results.tdd) {
          const summary = await this.contextService.generateAgentSummary(
            'tdd',
            this.resultToSections(results.tdd)
          );
          rollingContext = this.contextService.addDependency(rollingContext, 'tdd', summary);
        }
      }

      // Generate with chunked approach
      const result = await agent.generateChunked(jobId, rollingContext, chunkIndex);

      results[agentType] = result;
      totalTokens += result.totalTokens;

      if (result.overallQualityScore) {
        totalQualityScore += result.overallQualityScore;
        agentCount++;
      }

      // Generate agent summary for dependencies
      const summary = await this.contextService.generateAgentSummary(
        agentType,
        this.resultToSections(result)
      );
      agentSummaries[agentType] = summary;
      completedAgents.push(agentType);

      // Update checkpoint with completed agent
      await this.checkpointService.markAgentCompleted(jobId, agentType, summary);

      // Move to next agent in checkpoint
      const nextAgentIndex = documentTypes.indexOf(agentType) + 1;
      if (nextAgentIndex < documentTypes.length) {
        await this.checkpointService.advanceToNextAgent(
          jobId,
          documentTypes[nextAgentIndex]
        );
      }

      // Save agent result to job
      await this.saveAgentResult(jobId, agentType, result);
    }

    // Run verification if enabled
    let verificationResult = null;
    if (options.enableVerification !== false && Object.keys(results).length > 0) {
      console.log('Running verification agent...');
      const verificationAgent = new VerificationAgent(
        this.llmService,
        this.progressService
      );

      verificationResult = await verificationAgent.verify(
        jobId,
        extractedData,
        results
      );
      totalTokens += verificationResult.totalTokens;
    }

    // Calculate final scores
    const finalQualityScore = agentCount > 0
      ? Math.round(totalQualityScore / agentCount)
      : verificationResult?.overallQualityScore || 0;

    const durationMs = Date.now() - startTime;

    // Get chunk progress
    const chunkProgress = await this.chunkService.getChunkProgress(jobId);

    // Determine final status
    const hasWarnings = finalQualityScore < QUALITY_THRESHOLDS.PASS_THRESHOLD ||
      verificationResult?.verificationStatus === 'warnings';
    const finalStatus = hasWarnings ? 'completed_with_warnings' : 'completed';

    // Update job with final results
    await this.jobService.saveResults(
      jobId,
      {
        ...results,
        verification: verificationResult,
      },
      totalTokens,
      durationMs
    );

    await this.supabase
      .from('jobs')
      .update({
        status: finalStatus,
        quality_score: finalQualityScore,
        verification_status: verificationResult?.verificationStatus || 'skipped',
        completed_at: new Date().toISOString(),
        current_agent: null,
      })
      .eq('id', jobId);

    // Clean up checkpoint on success
    await this.checkpointService.deleteCheckpoint(jobId);

    console.log(
      `Job ${jobId} completed in ${durationMs}ms, quality: ${finalQualityScore}/100`
    );

    return {
      success: true,
      jobId,
      results: results as Record<GenerationAgentType, AgentResult>,
      verificationResult,
      qualityScore: finalQualityScore,
      totalTokens,
      durationMs,
      chunksCompleted: chunkProgress.completed,
      chunksTotal: chunkProgress.total,
    };
  }

  /**
   * Create agent instance by type with proper chunked generation
   */
  private createAgent(type: GenerationAgentType): {
    generateChunked: (
      jobId: string,
      context: RollingContext,
      startChunk?: number
    ) => Promise<AgentResult>;
  } {
    const agent = this.createLegacyAgent(type);
    const chunkDefs = this.chunkService.getChunkDefinitions(type);

    return {
      generateChunked: async (
        jobId: string,
        context: RollingContext,
        startChunk: number = 0
      ): Promise<AgentResult> => {
        // Initialize all chunks in database
        await this.chunkService.initializeChunks(jobId, type);

        const allResults: Array<{
          id: string;
          title: string;
          content: string;
          order: number;
          qualityScore?: number;
        }> = [];
        let totalTokens = 0;
        let totalQualityScore = 0;
        let scoredSections = 0;

        // Get all sections from agent
        const allSections = agent.getSections();

        // Build generation context
        const genContext = this.contextService.toGenerationContext(
          context,
          context.currentChunkSections
        );

        // Process each chunk starting from startChunk
        for (let i = startChunk; i < chunkDefs.length; i++) {
          const chunkDef = chunkDefs[i];
          const chunk = await this.chunkService.getChunk(jobId, type, i);

          if (!chunk) {
            console.error(`Chunk ${i} not found for ${type}`);
            continue;
          }

          // Skip already completed chunks
          if (chunk.status === 'completed' && chunk.sectionsContent) {
            console.log(`[${type}] Chunk ${i} already completed, loading`);
            const chunkSections = allSections.filter((s) =>
              chunk.sectionIds.includes(s.id)
            );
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
              scoredSections++;
            }
            continue;
          }

          console.log(`[${type}] Generating chunk ${i}: ${chunkDef.purpose}`);
          const chunkStartTime = Date.now();
          await this.chunkService.startChunk(chunk.id);

          try {
            // Generate sections for this chunk
            const chunkSections = allSections.filter((s) =>
              chunkDef.sectionIds.includes(s.id)
            );

            const sectionsContent: Record<string, string> = {};
            let chunkTokens = 0;
            let chunkQualitySum = 0;

            for (const section of chunkSections) {
              // Build prompt with context
              const prompt = agent.buildSectionPrompt(section, genContext);

              const { content, tokensUsed } = await this.llmService.generateSection(
                prompt,
                context.extractedData,
                { maxTokens: 8000 }
              );

              sectionsContent[section.id] = content;
              chunkTokens += tokensUsed;

              // Update generation context for next section
              genContext.previousSections[section.id] = content;

              // Quick validation
              const sectionScore = this.quickValidateSection(content);
              chunkQualitySum += sectionScore;

              allResults.push({
                id: section.id,
                title: section.title,
                content,
                order: section.order,
                qualityScore: sectionScore,
              });
            }

            const avgChunkScore = chunkSections.length > 0
              ? Math.round(chunkQualitySum / chunkSections.length)
              : 80;

            const chunkDuration = Date.now() - chunkStartTime;

            // Save chunk results
            await this.chunkService.completeChunk(
              chunk.id,
              sectionsContent,
              chunkTokens,
              chunkDuration,
              avgChunkScore,
              []
            );

            totalTokens += chunkTokens;
            totalQualityScore += avgChunkScore;
            scoredSections++;

            // Update rolling context with completed chunk
            context = await this.contextService.addCompletedChunk(
              context,
              type,
              i,
              chunkDef.sectionIds,
              sectionsContent,
              chunkTokens
            );

            // Save checkpoint after each chunk
            await this.checkpointService.saveCheckpoint(jobId, {
              currentAgent: type,
              currentChunkIndex: i + 1,
              rollingContext: context,
              lastSuccessfulChunkId: chunk.id,
            });

            console.log(`[${type}] Chunk ${i} completed: ${chunkDuration}ms, score ${avgChunkScore}`);

          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            console.error(`[${type}] Chunk ${i} failed:`, errorMessage);
            await this.chunkService.failChunk(chunk.id, errorMessage, true);
            await this.checkpointService.recordFailure(jobId, errorMessage);
            throw error;
          }
        }

        const overallScore = scoredSections > 0
          ? Math.round(totalQualityScore / scoredSections)
          : 0;

        return {
          sections: allResults.sort((a, b) => a.order - b.order),
          totalTokens,
          generatedAt: new Date().toISOString(),
          overallQualityScore: overallScore,
        };
      },
    };
  }

  /**
   * Quick validation of section content
   */
  private quickValidateSection(content: string): number {
    let score = 100;

    // Check minimum length
    if (content.length < 200) score -= 30;

    // Check for placeholders
    const placeholders = content.match(/\[TODO|TBD|XXX|\[placeholder/gi) || [];
    score -= placeholders.length * 5;

    // Check for tables (bonus)
    const tables = content.match(/\|[^|]+\|/g) || [];
    if (tables.length > 5) score += 5;

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Create legacy agent
   */
  private createLegacyAgent(type: GenerationAgentType): {
    generate: (
      jobId: string,
      extractedData: Record<string, unknown>,
      dependencies?: { systemAnalysis?: Record<string, unknown>; prd?: Record<string, unknown> }
    ) => Promise<AgentResult>;
  } {
    switch (type) {
      case 'system_analysis':
        return new SystemAnalysisAgent(
          this.llmService,
          this.progressService,
          this.qualityService
        );
      case 'prd':
        return new PrdAgent(
          this.llmService,
          this.progressService,
          this.qualityService
        );
      case 'tdd':
        return new TddAgent(
          this.llmService,
          this.progressService,
          this.qualityService
        );
      case 'rud':
        return new RudAgent(
          this.llmService,
          this.progressService,
          this.qualityService
        );
      default:
        throw new Error(`Unknown agent type: ${type}`);
    }
  }

  /**
   * Convert agent result to sections map
   */
  private resultToSections(result: AgentResult): Record<string, string> {
    const sections: Record<string, string> = {};
    for (const section of result.sections) {
      sections[section.id] = section.content;
    }
    return sections;
  }

  /**
   * Save agent result to job
   */
  private async saveAgentResult(
    jobId: string,
    agentType: GenerationAgentType,
    result: AgentResult
  ): Promise<void> {
    const columnName = `${agentType}_result`;
    await this.supabase
      .from('jobs')
      .update({ [columnName]: result })
      .eq('id', jobId);
  }

  /**
   * Load agent results from database
   */
  private async loadAgentResults(
    jobId: string,
    agentType: GenerationAgentType
  ): Promise<AgentResult | null> {
    const columnName = `${agentType}_result`;
    const { data, error } = await this.supabase
      .from('jobs')
      .select(columnName)
      .eq('id', jobId)
      .single();

    if (error || !data) return null;
    return data[columnName] as AgentResult | null;
  }

  /**
   * Check if job can be resumed
   */
  async canResumeJob(jobId: string): Promise<{
    canResume: boolean;
    reason?: string;
    progress?: {
      currentAgent: string;
      currentChunk: number;
      completedAgents: string[];
    };
  }> {
    const result = await this.checkpointService.canResume(jobId);

    if (!result.canResume) {
      return {
        canResume: false,
        reason: result.reason,
      };
    }

    return {
      canResume: true,
      progress: {
        currentAgent: result.checkpoint!.currentAgent,
        currentChunk: result.checkpoint!.currentChunkIndex,
        completedAgents: result.checkpoint!.completedAgents,
      },
    };
  }
}
