// Job Service - CRUD operations for jobs

import { SupabaseClient } from 'npm:@supabase/supabase-js@2.47.12';

type JobStatus = 'pending' | 'processing' | 'completed' | 'completed_with_warnings' | 'failed' | 'cancelled' | 'pending_retry';
type AgentType = 'system_analysis' | 'prd' | 'tdd';

interface Job {
  id: string;
  status: JobStatus;
  target_url: string;
  platform_name?: string;
  selected_version?: string;
  document_types: AgentType[];
  additional_notes?: string;
  extracted_data?: Record<string, unknown>;
  system_analysis_result?: Record<string, unknown>;
  prd_result?: Record<string, unknown>;
  tdd_result?: Record<string, unknown>;
  error_message?: string;
  error_details?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  started_at?: string;
  completed_at?: string;
  total_tokens_used?: number;
  total_duration_ms?: number;
}

interface CreateJobInput {
  target_url: string;
  document_types: AgentType[];
  platform_name?: string;
  selected_version?: string;
  additional_notes?: string;
  extracted_data?: Record<string, unknown>;
}

export class JobService {
  private supabase: SupabaseClient;

  constructor(supabase: SupabaseClient) {
    this.supabase = supabase;
  }

  /**
   * Create a new job
   */
  async createJob(input: CreateJobInput): Promise<Job> {
    const { data, error } = await this.supabase
      .from('jobs')
      .insert({
        target_url: input.target_url,
        document_types: input.document_types,
        platform_name: input.platform_name,
        selected_version: input.selected_version,
        additional_notes: input.additional_notes,
        extracted_data: input.extracted_data,
        status: 'pending',
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create job: ${error.message}`);
    }

    return data as Job;
  }

  /**
   * Get job by ID
   */
  async getJob(jobId: string): Promise<Job | null> {
    const { data, error } = await this.supabase
      .from('jobs')
      .select('*')
      .eq('id', jobId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // Not found
      }
      throw new Error(`Failed to get job: ${error.message}`);
    }

    return data as Job;
  }

  /**
   * Update job status
   */
  async updateStatus(
    jobId: string,
    status: JobStatus,
    errorMessage?: string
  ): Promise<void> {
    const updateData: Record<string, unknown> = {
      status,
      updated_at: new Date().toISOString(),
    };

    if (status === 'processing') {
      updateData.started_at = new Date().toISOString();
    }

    if (status === 'completed' || status === 'failed') {
      updateData.completed_at = new Date().toISOString();
    }

    if (errorMessage) {
      updateData.error_message = errorMessage;
    }

    const { error } = await this.supabase
      .from('jobs')
      .update(updateData)
      .eq('id', jobId);

    if (error) {
      throw new Error(`Failed to update job status: ${error.message}`);
    }
  }

  /**
   * Save extracted data to job
   */
  async saveExtractedData(
    jobId: string,
    extractedData: Record<string, unknown>
  ): Promise<void> {
    const { error } = await this.supabase
      .from('jobs')
      .update({
        extracted_data: extractedData,
        platform_name: extractedData.platformName as string,
        updated_at: new Date().toISOString(),
      })
      .eq('id', jobId);

    if (error) {
      throw new Error(`Failed to save extracted data: ${error.message}`);
    }
  }

  /**
   * Save agent result
   */
  async saveAgentResult(
    jobId: string,
    agentType: AgentType,
    result: Record<string, unknown>,
    tokensUsed?: number
  ): Promise<void> {
    const columnName = `${agentType}_result`;
    const updateData: Record<string, unknown> = {
      [columnName]: result,
      updated_at: new Date().toISOString(),
    };

    // Increment tokens if provided
    if (tokensUsed) {
      const { data: job } = await this.supabase
        .from('jobs')
        .select('total_tokens_used')
        .eq('id', jobId)
        .single();

      updateData.total_tokens_used = (job?.total_tokens_used || 0) + tokensUsed;
    }

    const { error } = await this.supabase
      .from('jobs')
      .update(updateData)
      .eq('id', jobId);

    if (error) {
      throw new Error(`Failed to save agent result: ${error.message}`);
    }
  }

  /**
   * Save all results at once
   */
  async saveResults(
    jobId: string,
    results: {
      system_analysis?: Record<string, unknown>;
      prd?: Record<string, unknown>;
      tdd?: Record<string, unknown>;
    },
    totalTokens?: number,
    durationMs?: number
  ): Promise<void> {
    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (results.system_analysis) {
      updateData.system_analysis_result = results.system_analysis;
    }
    if (results.prd) {
      updateData.prd_result = results.prd;
    }
    if (results.tdd) {
      updateData.tdd_result = results.tdd;
    }
    if (totalTokens) {
      updateData.total_tokens_used = totalTokens;
    }
    if (durationMs) {
      updateData.total_duration_ms = durationMs;
    }

    const { error } = await this.supabase
      .from('jobs')
      .update(updateData)
      .eq('id', jobId);

    if (error) {
      throw new Error(`Failed to save results: ${error.message}`);
    }
  }

  /**
   * Mark job as failed with error
   */
  async markFailed(
    jobId: string,
    errorMessage: string,
    errorDetails?: Record<string, unknown>
  ): Promise<void> {
    const { error } = await this.supabase
      .from('jobs')
      .update({
        status: 'failed',
        error_message: errorMessage,
        error_details: errorDetails,
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', jobId);

    if (error) {
      throw new Error(`Failed to mark job as failed: ${error.message}`);
    }
  }
}
