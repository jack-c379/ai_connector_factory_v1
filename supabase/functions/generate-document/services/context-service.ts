// Context Service - Manages rolling context window for memory-efficient generation
// Keeps context bounded to ~10K tokens through windowing and LLM summarization

import { LlmService } from './llm-service.ts';
import {
  RollingContext,
  ChunkSummary,
  DocumentSummary,
  GenerationAgentType,
  GenerationContext,
} from '../types/chunk-types.ts';

// Context budget in approximate tokens
const CONTEXT_BUDGET = {
  EXTRACTED_DATA: 4000,    // Fixed context
  RECENT_CHUNKS: 4000,     // Last 2 chunks
  DOCUMENT_SUMMARY: 1000,  // Condensed history
  DEPENDENCIES: 1500,      // Cross-agent summaries
  TOTAL: 10500,
};

const MAX_RECENT_CHUNKS = 2;

export class ContextService {
  private llmService: LlmService;

  constructor(llmService: LlmService) {
    this.llmService = llmService;
  }

  /**
   * Initialize rolling context for a new job
   */
  initializeContext(
    extractedData: Record<string, unknown>,
    platformName: string,
    selectedVersion: string,
    additionalNotes?: string
  ): RollingContext {
    return {
      extractedData: this.trimExtractedData(extractedData),
      platformName,
      selectedVersion,
      additionalNotes,
      recentChunks: [],
      documentSummary: '',
      currentChunkSections: {},
      dependencies: undefined,
    };
  }

  /**
   * Trim extracted data to fit within budget
   * Keeps essential fields, summarizes verbose ones
   */
  private trimExtractedData(data: Record<string, unknown>): Record<string, unknown> {
    const essential = [
      'platformName',
      'platformType',
      'company',
      'version',
      'description',
      'officialDocsUrl',
      'keyFeatures',
      'technicalDetails',
      'apiObjects',
      'endpoints',
      'securityFeatures',
      'changeTracking',
    ];

    const trimmed: Record<string, unknown> = {};

    for (const key of essential) {
      if (data[key] !== undefined) {
        trimmed[key] = data[key];
      }
    }

    // Trim raw content to just summary info
    if (data.rawContent && typeof data.rawContent === 'object') {
      const raw = data.rawContent as Record<string, unknown>;
      trimmed.rawContent = {
        url: raw.url,
        title: raw.title,
        metaDescription: raw.metaDescription,
        h1: raw.h1,
        // Skip full sections, mainContent, rawText to save tokens
      };
    }

    return trimmed;
  }

  /**
   * Add a completed chunk to the rolling context
   */
  async addCompletedChunk(
    context: RollingContext,
    agentType: GenerationAgentType,
    chunkIndex: number,
    sectionIds: string[],
    sectionsContent: Record<string, string>,
    tokensUsed: number
  ): Promise<RollingContext> {
    // Generate key points summary for this chunk
    const keyPoints = await this.extractKeyPoints(sectionsContent);

    const chunkSummary: ChunkSummary = {
      agentType,
      chunkIndex,
      sectionIds,
      keyPoints,
      tokensUsed,
    };

    // Add to recent chunks, keeping max 2
    const recentChunks = [...context.recentChunks, chunkSummary];
    if (recentChunks.length > MAX_RECENT_CHUNKS) {
      // Move oldest chunk to document summary before removing
      const oldestChunk = recentChunks.shift()!;
      context.documentSummary = await this.incorporateChunkIntoSummary(
        context.documentSummary,
        oldestChunk
      );
    }

    return {
      ...context,
      recentChunks,
      currentChunkSections: {}, // Clear for next chunk
    };
  }

  /**
   * Extract key points from section content using LLM
   */
  private async extractKeyPoints(
    sectionsContent: Record<string, string>
  ): Promise<string[]> {
    const contentSample = Object.entries(sectionsContent)
      .map(([id, content]) => `## ${id}\n${content.substring(0, 500)}...`)
      .join('\n\n');

    const prompt = `Extract 3-5 key technical points from this content. Focus on specific values, patterns, and decisions.

Content:
${contentSample}

Return a JSON array of strings, each a brief key point (max 50 words).
Example: ["OAuth2 with refresh tokens, 1 hour expiry", "Rate limit: 100 req/min with X-RateLimit-Remaining header"]`;

    try {
      const { content } = await this.llmService.extractWithGroq(prompt);
      const parsed = JSON.parse(content);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      // Fallback: extract first sentence from each section
      return Object.values(sectionsContent)
        .map(content => content.split('.')[0] + '.')
        .slice(0, 5);
    }
  }

  /**
   * Incorporate an old chunk into the document summary
   */
  private async incorporateChunkIntoSummary(
    currentSummary: string,
    chunk: ChunkSummary
  ): Promise<string> {
    const chunkInfo = `
Agent: ${chunk.agentType}
Chunk: ${chunk.chunkIndex}
Sections: ${chunk.sectionIds.join(', ')}
Key Points:
${chunk.keyPoints.map(p => `- ${p}`).join('\n')}`;

    if (!currentSummary) {
      return chunkInfo.trim();
    }

    // Merge into existing summary
    const prompt = `Merge this new chunk information into the existing summary. Keep it concise (max 500 words).

Existing Summary:
${currentSummary}

New Chunk:
${chunkInfo}

Return only the merged summary text, no explanation.`;

    try {
      const { content } = await this.llmService.extractWithGroq(prompt);
      return content.trim();
    } catch {
      // Fallback: simple append with truncation
      const combined = `${currentSummary}\n\n${chunkInfo}`;
      return combined.length > 2000 ? combined.substring(0, 2000) + '...' : combined;
    }
  }

  /**
   * Generate a document summary for cross-agent dependencies
   */
  async generateAgentSummary(
    agentType: GenerationAgentType,
    allSections: Record<string, string>
  ): Promise<DocumentSummary> {
    const sectionsSample = Object.entries(allSections)
      .map(([id, content]) => `## ${id}\n${content.substring(0, 300)}...`)
      .join('\n\n');

    const prompt = `Summarize this ${agentType} document for use by other agents. Extract:
1. Key technical decisions
2. Important values (endpoints, limits, formats)
3. Architecture patterns used

Document:
${sectionsSample}

Return JSON:
{
  "keyPoints": ["point1", "point2", ...],
  "importantValues": {"key": "value", ...}
}`;

    try {
      const { content } = await this.llmService.extractWithGroq(prompt);
      const parsed = JSON.parse(content);
      return {
        agentType,
        keyPoints: parsed.keyPoints || [],
        importantValues: parsed.importantValues || {},
        sectionsCompleted: Object.keys(allSections),
      };
    } catch {
      // Fallback
      return {
        agentType,
        keyPoints: [`${agentType} document completed`],
        importantValues: {},
        sectionsCompleted: Object.keys(allSections),
      };
    }
  }

  /**
   * Add dependency from a completed agent
   */
  addDependency(
    context: RollingContext,
    agentType: 'systemAnalysis' | 'prd',
    summary: DocumentSummary
  ): RollingContext {
    return {
      ...context,
      dependencies: {
        ...context.dependencies,
        [agentType]: summary,
      },
    };
  }

  /**
   * Build prompt context string from rolling context
   */
  buildPromptContext(context: RollingContext): string {
    const parts: string[] = [];

    // Platform info
    parts.push(`## Platform Context
Platform: ${context.platformName}
Version: ${context.selectedVersion}
${context.additionalNotes ? `Notes: ${context.additionalNotes}` : ''}`);

    // Key extracted data
    if (context.extractedData.technicalDetails) {
      const tech = context.extractedData.technicalDetails as Record<string, unknown>;
      parts.push(`## Technical Details
${JSON.stringify(tech, null, 2).substring(0, 1000)}`);
    }

    // Document summary (condensed history)
    if (context.documentSummary) {
      parts.push(`## Previous Progress Summary
${context.documentSummary}`);
    }

    // Recent chunks (last 2)
    if (context.recentChunks.length > 0) {
      const recentText = context.recentChunks
        .map(c => `### ${c.agentType} Chunk ${c.chunkIndex}
Sections: ${c.sectionIds.join(', ')}
Key Points:
${c.keyPoints.map(p => `- ${p}`).join('\n')}`)
        .join('\n\n');
      parts.push(`## Recent Context\n${recentText}`);
    }

    // Cross-agent dependencies
    if (context.dependencies) {
      const depsText: string[] = [];

      if (context.dependencies.systemAnalysis) {
        const sa = context.dependencies.systemAnalysis;
        depsText.push(`### System Analysis Summary
Key Points: ${sa.keyPoints.join('; ')}
Values: ${JSON.stringify(sa.importantValues)}`);
      }

      if (context.dependencies.prd) {
        const prd = context.dependencies.prd;
        depsText.push(`### PRD Summary
Key Points: ${prd.keyPoints.join('; ')}
Values: ${JSON.stringify(prd.importantValues)}`);
      }

      if (depsText.length > 0) {
        parts.push(`## Dependencies\n${depsText.join('\n\n')}`);
      }
    }

    // Current chunk sections (being generated)
    if (Object.keys(context.currentChunkSections).length > 0) {
      const currentText = Object.entries(context.currentChunkSections)
        .map(([id, content]) => `### ${id}\n${content.substring(0, 500)}...`)
        .join('\n\n');
      parts.push(`## Current Chunk Sections\n${currentText}`);
    }

    return parts.join('\n\n---\n\n');
  }

  /**
   * Convert rolling context to legacy GenerationContext for compatibility
   */
  toGenerationContext(
    rollingContext: RollingContext,
    previousSections: Record<string, string> = {}
  ): GenerationContext {
    return {
      extractedData: rollingContext.extractedData,
      platformName: rollingContext.platformName,
      selectedVersion: rollingContext.selectedVersion,
      additionalNotes: rollingContext.additionalNotes,
      previousSections,
      dependencies: rollingContext.dependencies ? {
        systemAnalysis: rollingContext.dependencies.systemAnalysis as unknown as Record<string, unknown>,
        prd: rollingContext.dependencies.prd as unknown as Record<string, unknown>,
      } : undefined,
    };
  }

  /**
   * Add a section to current chunk (while generating)
   */
  addSectionToCurrentChunk(
    context: RollingContext,
    sectionId: string,
    content: string
  ): RollingContext {
    return {
      ...context,
      currentChunkSections: {
        ...context.currentChunkSections,
        [sectionId]: content,
      },
    };
  }

  /**
   * Estimate token count for context
   */
  estimateTokenCount(context: RollingContext): number {
    // Rough estimate: 4 chars per token
    const json = JSON.stringify(context);
    return Math.ceil(json.length / 4);
  }

  /**
   * Check if context is within budget
   */
  isWithinBudget(context: RollingContext): boolean {
    return this.estimateTokenCount(context) <= CONTEXT_BUDGET.TOTAL;
  }
}
