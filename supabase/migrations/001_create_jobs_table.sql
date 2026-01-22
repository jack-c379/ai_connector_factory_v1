-- Create jobs table for tracking document generation jobs
CREATE TABLE public.jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Status tracking
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),

    -- Input configuration
    target_url TEXT NOT NULL,
    platform_name TEXT,
    selected_version TEXT,
    document_types TEXT[] NOT NULL DEFAULT ARRAY['system_analysis'],
    additional_notes TEXT,

    -- Extracted data from URL (cached)
    extracted_data JSONB,

    -- Results per agent type
    system_analysis_result JSONB,
    prd_result JSONB,
    tdd_result JSONB,

    -- Error tracking
    error_message TEXT,
    error_details JSONB,

    -- Metadata
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,

    -- Performance metrics
    total_tokens_used INTEGER DEFAULT 0,
    total_duration_ms INTEGER
);

-- Index for status queries
CREATE INDEX idx_jobs_status ON public.jobs(status);
CREATE INDEX idx_jobs_created_at ON public.jobs(created_at DESC);

-- Updated at trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER jobs_updated_at
    BEFORE UPDATE ON public.jobs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

-- Comments for documentation
COMMENT ON TABLE public.jobs IS 'Tracks document generation jobs for the URL Document Generator';
COMMENT ON COLUMN public.jobs.document_types IS 'Array of agent types to run: system_analysis, prd, tdd';
COMMENT ON COLUMN public.jobs.extracted_data IS 'Cached Groq-extracted structured data from URL';
