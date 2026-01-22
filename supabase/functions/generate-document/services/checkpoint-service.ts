// Checkpoint Service - Save and restore generation state for resume capability
// Enables recovery from failures and timeouts

import { SupabaseClient } from 'npm:@supabase/supabase-js@2.47.12';
import {
  JobCheckpoint,
  JobCheckpointRow,
  RollingContext,
  DocumentSummary,
  AgentType,
  GenerationAgentType,
  toJobCheckpoint,
} from '../types/chunk-types.ts';

const MAX_FAILURES_BEFORE_DISABLE = 5;

export class CheckpointService {
  private supabase: SupabaseClient;

  constructor(supabase: SupabaseClient) {
    this.supabase = supabase;
  }

  /**
   * Create or update checkpoint for a job
   */
  async saveCheckpoint(
    jobId: string,
    state: {
      currentAgent: AgentType;
      currentChunkIndex: number;
      rollingContext: RollingContext;
      documentSummary?: string;
      completedAgents?: GenerationAgentType[];
      agentSummaries?: Record<GenerationAgentType, DocumentSummary>;
      lastSuccessfulChunkId?: string;
    }
  ): Promise<JobCheckpoint> {
    const checkpointData = {
      job_id: jobId,
      current_agent: state.currentAgent,
      current_chunk_index: state.currentChunkIndex,
      rolling_context: state.rollingContext,
      document_summary: state.documentSummary || null,
      completed_agents: state.completedAgents || [],
      agent_summaries: state.agentSummaries || {},
      last_successful_chunk_id: state.lastSuccessfulChunkId || null,
      can_resume: true,
      failure_reason: null,
    };

    const { data, error } = await this.supabase
      .from('job_checkpoints')
      .upsert(checkpointData, {
        onConflict: 'job_id',
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to save checkpoint: ${error.message}`);
    }

    // Update job's last_checkpoint_at
    await this.supabase
      .from('jobs')
      .update({ last_checkpoint_at: new Date().toISOString() })
      .eq('id', jobId);

    return toJobCheckpoint(data as JobCheckpointRow);
  }

  /**
   * Load checkpoint for a job
   */
  async loadCheckpoint(jobId: string): Promise<JobCheckpoint | null> {
    const { data, error } = await this.supabase
      .from('job_checkpoints')
      .select('*')
      .eq('job_id', jobId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null; // Not found
      throw new Error(`Failed to load checkpoint: ${error.message}`);
    }

    return toJobCheckpoint(data as JobCheckpointRow);
  }

  /**
   * Check if a job can be resumed
   */
  async canResume(jobId: string): Promise<{
    canResume: boolean;
    reason?: string;
    checkpoint?: JobCheckpoint;
  }> {
    // Check job status
    const { data: job, error: jobError } = await this.supabase
      .from('jobs')
      .select('status, can_resume')
      .eq('id', jobId)
      .single();

    if (jobError) {
      return {
        canResume: false,
        reason: `Job not found: ${jobError.message}`,
      };
    }

    // Check if job is in a resumable state
    const resumableStatuses = ['processing', 'resumable', 'failed'];
    if (!resumableStatuses.includes(job.status)) {
      return {
        canResume: false,
        reason: `Job status '${job.status}' is not resumable`,
      };
    }

    if (!job.can_resume) {
      return {
        canResume: false,
        reason: 'Job has been marked as non-resumable',
      };
    }

    // Load checkpoint
    const checkpoint = await this.loadCheckpoint(jobId);
    if (!checkpoint) {
      return {
        canResume: false,
        reason: 'No checkpoint found for job',
      };
    }

    if (!checkpoint.canResume) {
      return {
        canResume: false,
        reason: checkpoint.failureReason || 'Checkpoint marked as non-resumable',
      };
    }

    // Validate checkpoint data
    if (!this.validateCheckpoint(checkpoint)) {
      return {
        canResume: false,
        reason: 'Checkpoint data is corrupted or invalid',
      };
    }

    return {
      canResume: true,
      checkpoint,
    };
  }

  /**
   * Validate checkpoint data integrity
   */
  private validateCheckpoint(checkpoint: JobCheckpoint): boolean {
    // Check required fields
    if (!checkpoint.currentAgent || checkpoint.currentChunkIndex < 0) {
      return false;
    }

    // Check rolling context structure
    if (!checkpoint.rollingContext) {
      return false;
    }

    // Verify context has required fields
    const ctx = checkpoint.rollingContext;
    if (typeof ctx.platformName !== 'string' || !ctx.extractedData) {
      return false;
    }

    return true;
  }

  /**
   * Mark checkpoint as having failed (with potential retry)
   */
  async recordFailure(
    jobId: string,
    reason: string
  ): Promise<{ canRetry: boolean; failureCount: number }> {
    const checkpoint = await this.loadCheckpoint(jobId);

    if (!checkpoint) {
      // Create a failure-only checkpoint
      await this.supabase
        .from('job_checkpoints')
        .insert({
          job_id: jobId,
          current_agent: 'system_analysis',
          current_chunk_index: 0,
          rolling_context: {},
          failure_reason: reason,
          failure_count: 1,
          can_resume: true,
        });

      return { canRetry: true, failureCount: 1 };
    }

    const newFailureCount = checkpoint.failureCount + 1;
    const canResume = newFailureCount < MAX_FAILURES_BEFORE_DISABLE;

    await this.supabase
      .from('job_checkpoints')
      .update({
        failure_reason: reason,
        failure_count: newFailureCount,
        can_resume: canResume,
      })
      .eq('job_id', jobId);

    // Also update job's can_resume flag
    if (!canResume) {
      await this.supabase
        .from('jobs')
        .update({ can_resume: false })
        .eq('id', jobId);
    }

    return { canRetry: canResume, failureCount: newFailureCount };
  }

  /**
   * Clear failure state for a successful resume
   */
  async clearFailure(jobId: string): Promise<void> {
    await this.supabase
      .from('job_checkpoints')
      .update({
        failure_reason: null,
        last_resumed_at: new Date().toISOString(),
      })
      .eq('job_id', jobId);
  }

  /**
   * Mark an agent as completed in the checkpoint
   */
  async markAgentCompleted(
    jobId: string,
    agentType: GenerationAgentType,
    summary: DocumentSummary
  ): Promise<void> {
    const checkpoint = await this.loadCheckpoint(jobId);
    if (!checkpoint) {
      throw new Error('No checkpoint found for job');
    }

    const completedAgents = [...checkpoint.completedAgents];
    if (!completedAgents.includes(agentType)) {
      completedAgents.push(agentType);
    }

    const agentSummaries = {
      ...checkpoint.agentSummaries,
      [agentType]: summary,
    };

    await this.supabase
      .from('job_checkpoints')
      .update({
        completed_agents: completedAgents,
        agent_summaries: agentSummaries,
      })
      .eq('job_id', jobId);
  }

  /**
   * Update rolling context in checkpoint
   */
  async updateRollingContext(
    jobId: string,
    rollingContext: RollingContext
  ): Promise<void> {
    await this.supabase
      .from('job_checkpoints')
      .update({
        rolling_context: rollingContext,
      })
      .eq('job_id', jobId);
  }

  /**
   * Update document summary in checkpoint
   */
  async updateDocumentSummary(
    jobId: string,
    documentSummary: string
  ): Promise<void> {
    await this.supabase
      .from('job_checkpoints')
      .update({
        document_summary: documentSummary,
      })
      .eq('job_id', jobId);
  }

  /**
   * Advance to next agent
   */
  async advanceToNextAgent(
    jobId: string,
    nextAgent: AgentType
  ): Promise<void> {
    await this.supabase
      .from('job_checkpoints')
      .update({
        current_agent: nextAgent,
        current_chunk_index: 0,
      })
      .eq('job_id', jobId);

    // Also update job's current_agent
    await this.supabase
      .from('jobs')
      .update({ current_agent: nextAgent })
      .eq('id', jobId);
  }

  /**
   * Advance to next chunk
   */
  async advanceToNextChunk(
    jobId: string,
    nextChunkIndex: number,
    lastSuccessfulChunkId: string
  ): Promise<void> {
    await this.supabase
      .from('job_checkpoints')
      .update({
        current_chunk_index: nextChunkIndex,
        last_successful_chunk_id: lastSuccessfulChunkId,
      })
      .eq('job_id', jobId);
  }

  /**
   * Delete checkpoint when job completes successfully
   */
  async deleteCheckpoint(jobId: string): Promise<void> {
    await this.supabase
      .from('job_checkpoints')
      .delete()
      .eq('job_id', jobId);
  }

  /**
   * Get resume information for display
   */
  async getResumeInfo(jobId: string): Promise<{
    canResume: boolean;
    currentAgent: string | null;
    currentChunk: number | null;
    completedAgents: string[];
    failureCount: number;
    lastCheckpoint: string | null;
  } | null> {
    const checkpoint = await this.loadCheckpoint(jobId);
    if (!checkpoint) return null;

    return {
      canResume: checkpoint.canResume,
      currentAgent: checkpoint.currentAgent,
      currentChunk: checkpoint.currentChunkIndex,
      completedAgents: checkpoint.completedAgents,
      failureCount: checkpoint.failureCount,
      lastCheckpoint: checkpoint.updatedAt,
    };
  }
}
