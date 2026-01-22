-- Migration: Create generation_chunks table for chunked document generation
-- Created: 2026-01-05
-- Purpose: Track individual chunks of document generation for resilience and resume capability

-- Create generation_chunks table
CREATE TABLE public.generation_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
    agent_type TEXT NOT NULL CHECK (agent_type IN ('system_analysis', 'prd', 'tdd')),
    chunk_index INTEGER NOT NULL CHECK (chunk_index >= 0),

    -- Section tracking
    section_ids TEXT[] NOT NULL,

    -- Status tracking
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'in_progress', 'completed', 'failed', 'retrying')),

    -- Generated content (saved immediately on completion)
    sections_content JSONB,

    -- Validation results
    validation_passed BOOLEAN,
    validation_score INTEGER CHECK (validation_score >= 0 AND validation_score <= 100),
    validation_issues JSONB,

    -- Retry tracking
    attempt_count INTEGER NOT NULL DEFAULT 1 CHECK (attempt_count >= 1),
    max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts >= 1),
    last_error TEXT,

    -- Performance metrics
    tokens_used INTEGER DEFAULT 0,
    duration_ms INTEGER DEFAULT 0,

    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,

    -- Ensure unique chunk per job/agent
    UNIQUE(job_id, agent_type, chunk_index)
);

-- Indexes for efficient queries
CREATE INDEX idx_generation_chunks_job_id
ON public.generation_chunks(job_id);

CREATE INDEX idx_generation_chunks_status
ON public.generation_chunks(job_id, status);

CREATE INDEX idx_generation_chunks_agent_status
ON public.generation_chunks(job_id, agent_type, status);

CREATE INDEX idx_generation_chunks_pending
ON public.generation_chunks(job_id, agent_type, chunk_index)
WHERE status = 'pending';

-- Updated at trigger
CREATE TRIGGER generation_chunks_updated_at
    BEFORE UPDATE ON public.generation_chunks
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

-- Comments
COMMENT ON TABLE public.generation_chunks IS
    'Tracks individual chunks of document generation for resilience and incremental progress';

COMMENT ON COLUMN public.generation_chunks.chunk_index IS
    'Zero-based index of this chunk within the agent (0-3 for most agents)';

COMMENT ON COLUMN public.generation_chunks.section_ids IS
    'Array of section IDs included in this chunk (e.g., [overview, authentication, api_architecture])';

COMMENT ON COLUMN public.generation_chunks.sections_content IS
    'JSON object mapping section_id to generated content, saved immediately on chunk completion';

COMMENT ON COLUMN public.generation_chunks.validation_score IS
    'Quality score 0-100, must be 80+ to pass without retry';

COMMENT ON COLUMN public.generation_chunks.attempt_count IS
    'Current attempt number (1 = first try, 2 = first retry, etc.)';

-- Enable RLS
ALTER TABLE public.generation_chunks ENABLE ROW LEVEL SECURITY;

-- Create policy for service role
CREATE POLICY "Enable all operations for service role" ON public.generation_chunks
    FOR ALL
    USING (true)
    WITH CHECK (true);
