// Progress Service - Real-time progress updates via Supabase Realtime
// Enhanced with chunk association for chunked generation

import { SupabaseClient } from 'npm:@supabase/supabase-js@2.47.12';

type AgentType = 'system_analysis' | 'prd' | 'tdd' | 'verification';
type ProgressStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'skipped';

interface SectionInfo {
  id: string;
  title: string;
  order: number;
  chunkIndex?: number; // Optional chunk association
}

export class ProgressService {
  private supabase: SupabaseClient;

  constructor(supabase: SupabaseClient) {
    this.supabase = supabase;
  }

  /**
   * Initialize progress records for all sections of an agent
   */
  async initializeProgress(
    jobId: string,
    agentType: AgentType,
    sections: SectionInfo[]
  ): Promise<void> {
    const records = sections.map((section) => ({
      job_id: jobId,
      agent_type: agentType,
      section_id: section.id,
      section_title: section.title,
      section_order: section.order,
      status: 'pending' as ProgressStatus,
      chunk_index: section.chunkIndex ?? null,
    }));

    const { error } = await this.supabase
      .from('job_progress')
      .upsert(records, {
        onConflict: 'job_id,agent_type,section_id',
      });

    if (error) {
      console.error('Failed to initialize progress:', error);
      throw error;
    }
  }

  /**
   * Initialize progress for a specific chunk's sections
   */
  async initializeChunkProgress(
    jobId: string,
    agentType: AgentType,
    chunkIndex: number,
    sections: SectionInfo[]
  ): Promise<void> {
    const records = sections.map((section) => ({
      job_id: jobId,
      agent_type: agentType,
      section_id: section.id,
      section_title: section.title,
      section_order: section.order,
      status: 'pending' as ProgressStatus,
      chunk_index: chunkIndex,
    }));

    const { error } = await this.supabase
      .from('job_progress')
      .upsert(records, {
        onConflict: 'job_id,agent_type,section_id',
      });

    if (error) {
      console.error('Failed to initialize chunk progress:', error);
      throw error;
    }
  }

  /**
   * Update progress for a specific section
   */
  async updateProgress(
    jobId: string,
    agentType: AgentType,
    sectionId: string,
    status: ProgressStatus,
    content?: string,
    errorMessage?: string,
    tokensUsed?: number
  ): Promise<void> {
    const updateData: Record<string, unknown> = {
      status,
      updated_at: new Date().toISOString(),
    };

    if (status === 'in_progress') {
      updateData.started_at = new Date().toISOString();
    }

    if (status === 'completed' || status === 'failed') {
      updateData.completed_at = new Date().toISOString();
    }

    if (content !== undefined) {
      updateData.content = content;
    }

    if (errorMessage) {
      updateData.error_message = errorMessage;
    }

    if (tokensUsed !== undefined) {
      updateData.tokens_used = tokensUsed;
    }

    const { error } = await this.supabase
      .from('job_progress')
      .update(updateData)
      .eq('job_id', jobId)
      .eq('agent_type', agentType)
      .eq('section_id', sectionId);

    if (error) {
      console.error('Failed to update progress:', error);
      throw error;
    }
  }

  /**
   * Mark section as in progress
   */
  async startSection(
    jobId: string,
    agentType: AgentType,
    sectionId: string
  ): Promise<void> {
    await this.updateProgress(jobId, agentType, sectionId, 'in_progress');
  }

  /**
   * Mark section as completed with content
   */
  async completeSection(
    jobId: string,
    agentType: AgentType,
    sectionId: string,
    content: string,
    tokensUsed?: number
  ): Promise<void> {
    await this.updateProgress(
      jobId,
      agentType,
      sectionId,
      'completed',
      content,
      undefined,
      tokensUsed
    );
  }

  /**
   * Mark section as failed
   */
  async failSection(
    jobId: string,
    agentType: AgentType,
    sectionId: string,
    errorMessage: string
  ): Promise<void> {
    await this.updateProgress(
      jobId,
      agentType,
      sectionId,
      'failed',
      undefined,
      errorMessage
    );
  }

  /**
   * Get all progress records for a job
   */
  async getProgress(jobId: string): Promise<
    Array<{
      agent_type: AgentType;
      section_id: string;
      section_title: string;
      section_order: number;
      status: ProgressStatus;
      content?: string;
    }>
  > {
    const { data, error } = await this.supabase
      .from('job_progress')
      .select('*')
      .eq('job_id', jobId)
      .order('section_order', { ascending: true });

    if (error) {
      throw new Error(`Failed to get progress: ${error.message}`);
    }

    return data || [];
  }

  /**
   * Get progress summary (counts by status)
   */
  async getProgressSummary(jobId: string): Promise<{
    total: number;
    pending: number;
    in_progress: number;
    completed: number;
    failed: number;
  }> {
    const progress = await this.getProgress(jobId);

    return {
      total: progress.length,
      pending: progress.filter((p) => p.status === 'pending').length,
      in_progress: progress.filter((p) => p.status === 'in_progress').length,
      completed: progress.filter((p) => p.status === 'completed').length,
      failed: progress.filter((p) => p.status === 'failed').length,
    };
  }

  /**
   * Calculate overall progress percentage
   */
  async getProgressPercentage(jobId: string): Promise<number> {
    const summary = await this.getProgressSummary(jobId);
    if (summary.total === 0) return 0;
    return Math.round((summary.completed / summary.total) * 100);
  }

  /**
   * Get progress for a specific chunk
   */
  async getChunkProgress(
    jobId: string,
    agentType: AgentType,
    chunkIndex: number
  ): Promise<
    Array<{
      section_id: string;
      section_title: string;
      section_order: number;
      status: ProgressStatus;
      content?: string;
      quality_score?: number;
    }>
  > {
    const { data, error } = await this.supabase
      .from('job_progress')
      .select('*')
      .eq('job_id', jobId)
      .eq('agent_type', agentType)
      .eq('chunk_index', chunkIndex)
      .order('section_order', { ascending: true });

    if (error) {
      throw new Error(`Failed to get chunk progress: ${error.message}`);
    }

    return data || [];
  }

  /**
   * Update quality score for a section
   */
  async updateQualityScore(
    jobId: string,
    agentType: AgentType,
    sectionId: string,
    qualityScore: number,
    verificationIssues?: Array<{ type: string; message: string }>
  ): Promise<void> {
    const updateData: Record<string, unknown> = {
      quality_score: qualityScore,
    };

    if (verificationIssues) {
      updateData.verification_issues = verificationIssues;
    }

    const { error } = await this.supabase
      .from('job_progress')
      .update(updateData)
      .eq('job_id', jobId)
      .eq('agent_type', agentType)
      .eq('section_id', sectionId);

    if (error) {
      console.error('Failed to update quality score:', error);
    }
  }

  /**
   * Bulk complete sections for a chunk
   */
  async bulkCompleteSections(
    jobId: string,
    agentType: AgentType,
    sections: Array<{
      sectionId: string;
      content: string;
      tokensUsed?: number;
      qualityScore?: number;
    }>
  ): Promise<void> {
    const updates = sections.map(async (section) => {
      const updateData: Record<string, unknown> = {
        status: 'completed',
        content: section.content,
        completed_at: new Date().toISOString(),
      };

      if (section.tokensUsed !== undefined) {
        updateData.tokens_used = section.tokensUsed;
      }

      if (section.qualityScore !== undefined) {
        updateData.quality_score = section.qualityScore;
      }

      return this.supabase
        .from('job_progress')
        .update(updateData)
        .eq('job_id', jobId)
        .eq('agent_type', agentType)
        .eq('section_id', section.sectionId);
    });

    await Promise.all(updates);
  }

  /**
   * Reset progress for a chunk (for retry)
   */
  async resetChunkProgress(
    jobId: string,
    agentType: AgentType,
    chunkIndex: number
  ): Promise<void> {
    const { error } = await this.supabase
      .from('job_progress')
      .update({
        status: 'pending',
        content: null,
        error_message: null,
        quality_score: null,
        verification_issues: null,
        started_at: null,
        completed_at: null,
      })
      .eq('job_id', jobId)
      .eq('agent_type', agentType)
      .eq('chunk_index', chunkIndex);

    if (error) {
      throw new Error(`Failed to reset chunk progress: ${error.message}`);
    }
  }

  /**
   * Get aggregated progress by chunk
   */
  async getProgressByChunk(
    jobId: string,
    agentType: AgentType
  ): Promise<
    Array<{
      chunkIndex: number;
      total: number;
      completed: number;
      failed: number;
      percentage: number;
    }>
  > {
    const { data, error } = await this.supabase
      .from('job_progress')
      .select('chunk_index, status')
      .eq('job_id', jobId)
      .eq('agent_type', agentType)
      .not('chunk_index', 'is', null);

    if (error) {
      throw new Error(`Failed to get progress by chunk: ${error.message}`);
    }

    // Group by chunk_index
    const byChunk = new Map<number, { total: number; completed: number; failed: number }>();

    for (const row of data || []) {
      const idx = row.chunk_index as number;
      if (!byChunk.has(idx)) {
        byChunk.set(idx, { total: 0, completed: 0, failed: 0 });
      }
      const chunk = byChunk.get(idx)!;
      chunk.total++;
      if (row.status === 'completed') chunk.completed++;
      if (row.status === 'failed') chunk.failed++;
    }

    // Convert to array
    return Array.from(byChunk.entries())
      .map(([chunkIndex, stats]) => ({
        chunkIndex,
        ...stats,
        percentage: stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0,
      }))
      .sort((a, b) => a.chunkIndex - b.chunkIndex);
  }
}
