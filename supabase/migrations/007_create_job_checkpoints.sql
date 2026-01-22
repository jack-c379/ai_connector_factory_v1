-- Migration: Create job_checkpoints table for resume capability
-- Created: 2026-01-05
-- Purpose: Save generation state for resume after failures or timeouts

-- Create job_checkpoints table
CREATE TABLE public.job_checkpoints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,

    -- Current position
    current_agent TEXT NOT NULL CHECK (current_agent IN ('system_analysis', 'prd', 'tdd', 'verification')),
    current_chunk_index INTEGER NOT NULL DEFAULT 0 CHECK (current_chunk_index >= 0),

    -- Rolling context (limited to ~10K tokens)
    rolling_context JSONB NOT NULL DEFAULT '{}',

    -- LLM-generated document summary for context
    document_summary TEXT,

    -- Completed agents tracking
    completed_agents TEXT[] NOT NULL DEFAULT '{}',

    -- Agent summaries for cross-agent dependencies
    agent_summaries JSONB DEFAULT '{}',

    -- Last successful chunk reference
    last_successful_chunk_id UUID REFERENCES public.generation_chunks(id),

    -- Failure tracking
    failure_reason TEXT,
    failure_count INTEGER NOT NULL DEFAULT 0,

    -- Resume metadata
    can_resume BOOLEAN NOT NULL DEFAULT TRUE,
    last_resumed_at TIMESTAMPTZ,

    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Only one checkpoint per job
    UNIQUE(job_id)
);

-- Indexes
CREATE INDEX idx_job_checkpoints_job_id
ON public.job_checkpoints(job_id);

CREATE INDEX idx_job_checkpoints_resumable
ON public.job_checkpoints(job_id)
WHERE can_resume = TRUE;

-- Updated at trigger
CREATE TRIGGER job_checkpoints_updated_at
    BEFORE UPDATE ON public.job_checkpoints
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

-- Comments
COMMENT ON TABLE public.job_checkpoints IS
    'Saves generation state for resume capability after failures or timeouts';

COMMENT ON COLUMN public.job_checkpoints.current_agent IS
    'The agent type currently being processed';

COMMENT ON COLUMN public.job_checkpoints.current_chunk_index IS
    'The chunk index to resume from for the current agent';

COMMENT ON COLUMN public.job_checkpoints.rolling_context IS
    'Rolling context window containing recent chunks and summaries (~10K tokens max)';

COMMENT ON COLUMN public.job_checkpoints.document_summary IS
    'LLM-generated summary of document so far for context condensation';

COMMENT ON COLUMN public.job_checkpoints.completed_agents IS
    'Array of agent types that have completed all chunks';

COMMENT ON COLUMN public.job_checkpoints.agent_summaries IS
    'Key summaries from completed agents for cross-agent dependencies';

COMMENT ON COLUMN public.job_checkpoints.can_resume IS
    'Whether this job can be resumed (false if too many failures or corruption detected)';

-- Enable RLS
ALTER TABLE public.job_checkpoints ENABLE ROW LEVEL SECURITY;

-- Create policy for service role
CREATE POLICY "Enable all operations for service role" ON public.job_checkpoints
    FOR ALL
    USING (true)
    WITH CHECK (true);
