// Chunk Service - Manages chunked document generation lifecycle
// Handles chunk creation, status updates, and incremental saves

import { SupabaseClient } from 'npm:@supabase/supabase-js@2.47.12';
import {
  GenerationChunk,
  GenerationChunkRow,
  GenerationAgentType,
  ChunkStatus,
  ChunkDefinition,
  ValidationIssue,
  CHUNK_DEFINITIONS,
  QUALITY_THRESHOLDS,
  toGenerationChunk,
} from '../types/chunk-types.ts';

export class ChunkService {
  private supabase: SupabaseClient;

  constructor(supabase: SupabaseClient) {
    this.supabase = supabase;
  }

  /**
   * Get chunk definitions for an agent type
   */
  getChunkDefinitions(agentType: GenerationAgentType): ChunkDefinition[] {
    return CHUNK_DEFINITIONS[agentType] || [];
  }

  /**
   * Initialize all chunks for a job/agent
   */
  async initializeChunks(
    jobId: string,
    agentType: GenerationAgentType
  ): Promise<GenerationChunk[]> {
    const definitions = this.getChunkDefinitions(agentType);

    const chunks = definitions.map((def) => ({
      job_id: jobId,
      agent_type: agentType,
      chunk_index: def.index,
      section_ids: def.sectionIds,
      status: 'pending' as ChunkStatus,
      attempt_count: 1,
      max_attempts: QUALITY_THRESHOLDS.MAX_CHUNK_ATTEMPTS,
      tokens_used: 0,
      duration_ms: 0,
    }));

    const { data, error } = await this.supabase
      .from('generation_chunks')
      .upsert(chunks, {
        onConflict: 'job_id,agent_type,chunk_index',
      })
      .select();

    if (error) {
      throw new Error(`Failed to initialize chunks: ${error.message}`);
    }

    return (data as GenerationChunkRow[]).map(toGenerationChunk);
  }

  /**
   * Get a specific chunk
   */
  async getChunk(
    jobId: string,
    agentType: GenerationAgentType,
    chunkIndex: number
  ): Promise<GenerationChunk | null> {
    const { data, error } = await this.supabase
      .from('generation_chunks')
      .select('*')
      .eq('job_id', jobId)
      .eq('agent_type', agentType)
      .eq('chunk_index', chunkIndex)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null; // Not found
      throw new Error(`Failed to get chunk: ${error.message}`);
    }

    return toGenerationChunk(data as GenerationChunkRow);
  }

  /**
   * Get all chunks for a job/agent
   */
  async getChunks(
    jobId: string,
    agentType: GenerationAgentType
  ): Promise<GenerationChunk[]> {
    const { data, error } = await this.supabase
      .from('generation_chunks')
      .select('*')
      .eq('job_id', jobId)
      .eq('agent_type', agentType)
      .order('chunk_index', { ascending: true });

    if (error) {
      throw new Error(`Failed to get chunks: ${error.message}`);
    }

    return (data as GenerationChunkRow[]).map(toGenerationChunk);
  }

  /**
   * Get the next pending or retrying chunk for a job/agent
   */
  async getNextChunk(
    jobId: string,
    agentType: GenerationAgentType
  ): Promise<GenerationChunk | null> {
    const { data, error } = await this.supabase
      .from('generation_chunks')
      .select('*')
      .eq('job_id', jobId)
      .eq('agent_type', agentType)
      .in('status', ['pending', 'retrying'])
      .order('chunk_index', { ascending: true })
      .limit(1)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null; // No pending chunks
      throw new Error(`Failed to get next chunk: ${error.message}`);
    }

    return toGenerationChunk(data as GenerationChunkRow);
  }

  /**
   * Mark chunk as in progress
   */
  async startChunk(chunkId: string): Promise<void> {
    const { error } = await this.supabase
      .from('generation_chunks')
      .update({
        status: 'in_progress',
        started_at: new Date().toISOString(),
      })
      .eq('id', chunkId);

    if (error) {
      throw new Error(`Failed to start chunk: ${error.message}`);
    }
  }

  /**
   * Save chunk results and mark as completed
   */
  async completeChunk(
    chunkId: string,
    sectionsContent: Record<string, string>,
    tokensUsed: number,
    durationMs: number,
    validationScore: number,
    validationIssues: ValidationIssue[] = []
  ): Promise<void> {
    const validationPassed = validationScore >= QUALITY_THRESHOLDS.PASS_THRESHOLD;

    const { error } = await this.supabase
      .from('generation_chunks')
      .update({
        status: 'completed',
        sections_content: sectionsContent,
        tokens_used: tokensUsed,
        duration_ms: durationMs,
        validation_passed: validationPassed,
        validation_score: validationScore,
        validation_issues: validationIssues,
        completed_at: new Date().toISOString(),
      })
      .eq('id', chunkId);

    if (error) {
      throw new Error(`Failed to complete chunk: ${error.message}`);
    }

    // Update job's completed_chunks count
    await this.incrementCompletedChunks(chunkId);
  }

  /**
   * Mark chunk as failed
   */
  async failChunk(
    chunkId: string,
    errorMessage: string,
    shouldRetry: boolean = false
  ): Promise<boolean> {
    // Get current attempt count
    const { data: chunk, error: fetchError } = await this.supabase
      .from('generation_chunks')
      .select('attempt_count, max_attempts, job_id')
      .eq('id', chunkId)
      .single();

    if (fetchError) {
      throw new Error(`Failed to fetch chunk for retry check: ${fetchError.message}`);
    }

    const canRetry = shouldRetry &&
      chunk.attempt_count < chunk.max_attempts;

    const newStatus = canRetry ? 'retrying' : 'failed';

    const { error } = await this.supabase
      .from('generation_chunks')
      .update({
        status: newStatus,
        last_error: errorMessage,
        attempt_count: canRetry ? chunk.attempt_count + 1 : chunk.attempt_count,
        completed_at: canRetry ? null : new Date().toISOString(),
      })
      .eq('id', chunkId);

    if (error) {
      throw new Error(`Failed to fail chunk: ${error.message}`);
    }

    return canRetry;
  }

  /**
   * Update chunk validation results (for retry with feedback)
   */
  async updateValidation(
    chunkId: string,
    validationScore: number,
    validationIssues: ValidationIssue[]
  ): Promise<void> {
    const validationPassed = validationScore >= QUALITY_THRESHOLDS.PASS_THRESHOLD;

    const { error } = await this.supabase
      .from('generation_chunks')
      .update({
        validation_passed: validationPassed,
        validation_score: validationScore,
        validation_issues: validationIssues,
      })
      .eq('id', chunkId);

    if (error) {
      throw new Error(`Failed to update validation: ${error.message}`);
    }
  }

  /**
   * Increment the job's completed_chunks count
   */
  private async incrementCompletedChunks(chunkId: string): Promise<void> {
    // Get job_id from chunk
    const { data: chunk, error: fetchError } = await this.supabase
      .from('generation_chunks')
      .select('job_id')
      .eq('id', chunkId)
      .single();

    if (fetchError) {
      console.error('Failed to fetch job_id for chunk:', fetchError);
      return;
    }

    // Try RPC first
    const { error } = await this.supabase
      .rpc('increment_completed_chunks', { p_job_id: chunk.job_id });

    // If RPC doesn't exist, get current value and increment manually
    if (error) {
      const { data: job } = await this.supabase
        .from('jobs')
        .select('completed_chunks')
        .eq('id', chunk.job_id)
        .single();

      const currentCount = job?.completed_chunks || 0;

      const { error: updateError } = await this.supabase
        .from('jobs')
        .update({ completed_chunks: currentCount + 1 })
        .eq('id', chunk.job_id);

      if (updateError) {
        console.error('Failed to increment completed_chunks:', updateError);
      }
    }
  }

  /**
   * Get chunk progress for a job
   */
  async getChunkProgress(jobId: string): Promise<{
    total: number;
    completed: number;
    failed: number;
    pending: number;
    inProgress: number;
    percentage: number;
  }> {
    const { data, error } = await this.supabase
      .from('generation_chunks')
      .select('status')
      .eq('job_id', jobId);

    if (error) {
      throw new Error(`Failed to get chunk progress: ${error.message}`);
    }

    const chunks = data || [];
    const total = chunks.length;
    const completed = chunks.filter(c => c.status === 'completed').length;
    const failed = chunks.filter(c => c.status === 'failed').length;
    const pending = chunks.filter(c => c.status === 'pending' || c.status === 'retrying').length;
    const inProgress = chunks.filter(c => c.status === 'in_progress').length;

    return {
      total,
      completed,
      failed,
      pending,
      inProgress,
      percentage: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  }

  /**
   * Get all completed sections content for an agent
   */
  async getCompletedSections(
    jobId: string,
    agentType: GenerationAgentType
  ): Promise<Record<string, string>> {
    const { data, error } = await this.supabase
      .from('generation_chunks')
      .select('sections_content')
      .eq('job_id', jobId)
      .eq('agent_type', agentType)
      .eq('status', 'completed')
      .order('chunk_index', { ascending: true });

    if (error) {
      throw new Error(`Failed to get completed sections: ${error.message}`);
    }

    // Merge all sections from completed chunks
    const allSections: Record<string, string> = {};
    for (const chunk of data || []) {
      if (chunk.sections_content) {
        Object.assign(allSections, chunk.sections_content);
      }
    }

    return allSections;
  }

  /**
   * Check if all chunks for an agent are completed
   */
  async isAgentComplete(
    jobId: string,
    agentType: GenerationAgentType
  ): Promise<boolean> {
    const chunks = await this.getChunks(jobId, agentType);
    return chunks.length > 0 && chunks.every(c => c.status === 'completed');
  }

  /**
   * Check if any chunk has failed (without retry)
   */
  async hasFailedChunks(
    jobId: string,
    agentType: GenerationAgentType
  ): Promise<boolean> {
    const chunks = await this.getChunks(jobId, agentType);
    return chunks.some(c => c.status === 'failed');
  }

  /**
   * Reset failed chunks to pending for retry
   */
  async resetFailedChunks(
    jobId: string,
    agentType: GenerationAgentType
  ): Promise<number> {
    const { data, error } = await this.supabase
      .from('generation_chunks')
      .update({
        status: 'pending',
        attempt_count: 1,
        last_error: null,
        sections_content: null,
        validation_passed: null,
        validation_score: null,
        validation_issues: null,
        started_at: null,
        completed_at: null,
      })
      .eq('job_id', jobId)
      .eq('agent_type', agentType)
      .eq('status', 'failed')
      .select();

    if (error) {
      throw new Error(`Failed to reset chunks: ${error.message}`);
    }

    return data?.length || 0;
  }

  /**
   * Get total tokens used for a job
   */
  async getTotalTokensUsed(jobId: string): Promise<number> {
    const { data, error } = await this.supabase
      .from('generation_chunks')
      .select('tokens_used')
      .eq('job_id', jobId)
      .eq('status', 'completed');

    if (error) {
      throw new Error(`Failed to get tokens: ${error.message}`);
    }

    return (data || []).reduce((sum, c) => sum + (c.tokens_used || 0), 0);
  }

  /**
   * Get average validation score for a job
   */
  async getAverageValidationScore(jobId: string): Promise<number> {
    const { data, error } = await this.supabase
      .from('generation_chunks')
      .select('validation_score')
      .eq('job_id', jobId)
      .eq('status', 'completed')
      .not('validation_score', 'is', null);

    if (error) {
      throw new Error(`Failed to get validation scores: ${error.message}`);
    }

    if (!data || data.length === 0) return 0;

    const sum = data.reduce((acc, c) => acc + (c.validation_score || 0), 0);
    return Math.round(sum / data.length);
  }
}
