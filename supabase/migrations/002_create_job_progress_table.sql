-- Create job_progress table for real-time progress tracking
CREATE TABLE public.job_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,

    -- Progress identification
    agent_type TEXT NOT NULL
        CHECK (agent_type IN ('system_analysis', 'prd', 'tdd')),
    section_id TEXT NOT NULL,
    section_title TEXT NOT NULL,
    section_order INTEGER NOT NULL,

    -- Status
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'in_progress', 'completed', 'failed', 'skipped')),

    -- Content (populated when section completes)
    content TEXT,

    -- Error info (if failed)
    error_message TEXT,

    -- Timing
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,

    -- Metadata
    tokens_used INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE(job_id, agent_type, section_id)
);

-- Index for real-time queries
CREATE INDEX idx_job_progress_job_id ON public.job_progress(job_id);
CREATE INDEX idx_job_progress_status ON public.job_progress(job_id, status);
CREATE INDEX idx_job_progress_agent ON public.job_progress(job_id, agent_type);

-- Updated at trigger (reuse function from 001)
CREATE TRIGGER job_progress_updated_at
    BEFORE UPDATE ON public.job_progress
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

-- Enable real-time for this table
ALTER PUBLICATION supabase_realtime ADD TABLE public.job_progress;

-- Comments
COMMENT ON TABLE public.job_progress IS 'Real-time progress tracking for each section of document generation';
COMMENT ON COLUMN public.job_progress.agent_type IS 'Which agent is generating: system_analysis, prd, or tdd';
COMMENT ON COLUMN public.job_progress.section_order IS 'Order to display sections (1-10 typically)';
