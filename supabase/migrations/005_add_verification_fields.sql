-- Migration: Add verification fields for quality assurance system
-- Created: 2026-01-05

-- Add verification-related fields to jobs table
ALTER TABLE public.jobs
ADD COLUMN IF NOT EXISTS verification_result JSONB,
ADD COLUMN IF NOT EXISTS quality_score INTEGER,
ADD COLUMN IF NOT EXISTS verification_status TEXT
    CHECK (verification_status IN ('pending', 'passed', 'failed', 'warnings')),
ADD COLUMN IF NOT EXISTS regeneration_count INTEGER DEFAULT 0;

-- Add verification fields to job_progress table
ALTER TABLE public.job_progress
ADD COLUMN IF NOT EXISTS quality_score INTEGER,
ADD COLUMN IF NOT EXISTS verification_issues JSONB;

-- Drop existing constraint if it exists (safely)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'job_progress_agent_type_check'
    ) THEN
        ALTER TABLE public.job_progress DROP CONSTRAINT job_progress_agent_type_check;
    END IF;
END $$;

-- Add updated constraint to include verification agent type
ALTER TABLE public.job_progress
ADD CONSTRAINT job_progress_agent_type_check
CHECK (agent_type IN ('system_analysis', 'prd', 'tdd', 'verification'));

-- Create verification_issues table for detailed tracking
CREATE TABLE IF NOT EXISTS public.verification_issues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
    section_id TEXT NOT NULL,
    agent_type TEXT NOT NULL CHECK (agent_type IN ('system_analysis', 'prd', 'tdd')),
    issue_type TEXT NOT NULL CHECK (issue_type IN (
        'hallucination',
        'inconsistency',
        'missing_data',
        'invalid_table',
        'syntax_error',
        'missing_section',
        'placeholder_value'
    )),
    severity TEXT NOT NULL CHECK (severity IN ('critical', 'warning', 'info')),
    message TEXT NOT NULL,
    location TEXT,
    expected_value TEXT,
    found_value TEXT,
    suggested_fix TEXT,
    resolved BOOLEAN DEFAULT FALSE,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes for verification_issues
CREATE INDEX IF NOT EXISTS idx_verification_issues_job_id
ON public.verification_issues(job_id);

CREATE INDEX IF NOT EXISTS idx_verification_issues_severity
ON public.verification_issues(job_id, severity);

CREATE INDEX IF NOT EXISTS idx_verification_issues_unresolved
ON public.verification_issues(job_id)
WHERE resolved = FALSE;

-- Add comments
COMMENT ON TABLE public.verification_issues IS
    'Detailed verification issues found during document quality validation';

COMMENT ON COLUMN public.jobs.verification_result IS
    'Complete verification result JSON including scores and issues';

COMMENT ON COLUMN public.jobs.quality_score IS
    'Overall quality score (0-100), must be 80+ to pass';

COMMENT ON COLUMN public.jobs.verification_status IS
    'Verification status: pending, passed (80+), warnings (60-79), failed (<60)';

COMMENT ON COLUMN public.jobs.regeneration_count IS
    'Number of regeneration attempts for failed sections (max 2)';

-- Enable RLS on verification_issues table
ALTER TABLE public.verification_issues ENABLE ROW LEVEL SECURITY;

-- Create policy for verification_issues (same pattern as other tables)
CREATE POLICY "Enable all operations for service role" ON public.verification_issues
    FOR ALL
    USING (true)
    WITH CHECK (true);
