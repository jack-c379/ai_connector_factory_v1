-- Migration: Update jobs and job_progress tables to support chunked generation
-- Created: 2026-01-05
-- Purpose: Add fields for chunk tracking, resume capability, and status updates

-- Add new columns for chunked generation
ALTER TABLE public.jobs
ADD COLUMN IF NOT EXISTS generation_mode TEXT NOT NULL DEFAULT 'chunked'
    CHECK (generation_mode IN ('sequential', 'chunked')),
ADD COLUMN IF NOT EXISTS total_chunks INTEGER,
ADD COLUMN IF NOT EXISTS completed_chunks INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS current_agent TEXT
    CHECK (current_agent IS NULL OR current_agent IN ('system_analysis', 'prd', 'tdd', 'verification')),
ADD COLUMN IF NOT EXISTS can_resume BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS last_checkpoint_at TIMESTAMPTZ;

-- Update status constraint to include 'completed_with_warnings'
-- First drop existing constraint
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'jobs_status_check'
    ) THEN
        ALTER TABLE public.jobs DROP CONSTRAINT jobs_status_check;
    END IF;
END $$;

-- Add updated constraint with new status
ALTER TABLE public.jobs
ADD CONSTRAINT jobs_status_check
CHECK (status IN ('pending', 'processing', 'completed', 'completed_with_warnings', 'failed', 'cancelled', 'resumable'));

-- Update verification_status constraint to include 'skipped'
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'jobs_verification_status_check'
    ) THEN
        ALTER TABLE public.jobs DROP CONSTRAINT jobs_verification_status_check;
    END IF;
END $$;

ALTER TABLE public.jobs
ADD CONSTRAINT jobs_verification_status_check
CHECK (verification_status IS NULL OR verification_status IN ('pending', 'passed', 'failed', 'warnings', 'skipped'));

-- Create index for resumable jobs
CREATE INDEX IF NOT EXISTS idx_jobs_resumable
ON public.jobs(id)
WHERE status = 'resumable' AND can_resume = TRUE;

-- Create index for chunk progress tracking
CREATE INDEX IF NOT EXISTS idx_jobs_in_progress
ON public.jobs(id, current_agent)
WHERE status = 'processing';

-- Comments
COMMENT ON COLUMN public.jobs.generation_mode IS
    'Generation mode: sequential (legacy) or chunked (new)';

COMMENT ON COLUMN public.jobs.total_chunks IS
    'Total number of chunks across all requested agents';

COMMENT ON COLUMN public.jobs.completed_chunks IS
    'Number of chunks successfully completed';

COMMENT ON COLUMN public.jobs.current_agent IS
    'The agent currently being processed (null when not processing)';

COMMENT ON COLUMN public.jobs.can_resume IS
    'Whether this job can be resumed after failure';

COMMENT ON COLUMN public.jobs.last_checkpoint_at IS
    'Timestamp of last checkpoint save for resume capability';

-- Create helper function to calculate chunk progress percentage
CREATE OR REPLACE FUNCTION get_job_progress_percentage(p_job_id UUID)
RETURNS INTEGER AS $$
DECLARE
    v_total INTEGER;
    v_completed INTEGER;
BEGIN
    SELECT total_chunks, completed_chunks
    INTO v_total, v_completed
    FROM public.jobs
    WHERE id = p_job_id;

    IF v_total IS NULL OR v_total = 0 THEN
        RETURN 0;
    END IF;

    RETURN ROUND((v_completed::NUMERIC / v_total::NUMERIC) * 100)::INTEGER;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION get_job_progress_percentage IS
    'Returns the percentage of chunks completed for a job (0-100)';

-- Add chunk_index to job_progress for chunk association
ALTER TABLE public.job_progress
ADD COLUMN IF NOT EXISTS chunk_index INTEGER;

-- Create index for chunk-based queries
CREATE INDEX IF NOT EXISTS idx_job_progress_chunk
ON public.job_progress(job_id, agent_type, chunk_index);

COMMENT ON COLUMN public.job_progress.chunk_index IS
    'The chunk index this section belongs to (null for legacy non-chunked jobs)';

-- Create helper function to increment completed_chunks
CREATE OR REPLACE FUNCTION increment_completed_chunks(p_job_id UUID)
RETURNS void AS $$
BEGIN
    UPDATE public.jobs
    SET completed_chunks = COALESCE(completed_chunks, 0) + 1
    WHERE id = p_job_id;
END;
$$ LANGUAGE plpgsql;
