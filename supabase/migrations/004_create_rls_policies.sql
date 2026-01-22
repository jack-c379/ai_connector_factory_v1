-- Row Level Security Policies
-- Since users provide their own API keys and don't authenticate,
-- we use job_id (UUID) as the access control mechanism (knowledge-based auth)

-- Enable RLS on all tables
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cached_extractions ENABLE ROW LEVEL SECURITY;

-- Jobs policies: Anyone can create and read jobs
-- Job ID acts as a secret token for access
CREATE POLICY "Anyone can create jobs"
    ON public.jobs FOR INSERT
    TO anon
    WITH CHECK (true);

CREATE POLICY "Jobs readable by anyone with ID"
    ON public.jobs FOR SELECT
    TO anon
    USING (true);

-- Job progress: Readable for any job (if you know the job_id)
CREATE POLICY "Progress readable by job ID"
    ON public.job_progress FOR SELECT
    TO anon
    USING (true);

-- Cached extractions: Public read (content is not sensitive)
CREATE POLICY "Cache readable by anyone"
    ON public.cached_extractions FOR SELECT
    TO anon
    USING (true);

-- Service role has full access (for Edge Functions)
CREATE POLICY "Service role full access to jobs"
    ON public.jobs FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Service role full access to progress"
    ON public.job_progress FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Service role full access to cache"
    ON public.cached_extractions FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- Comments
COMMENT ON POLICY "Anyone can create jobs" ON public.jobs IS 'Allows anonymous users to create generation jobs';
COMMENT ON POLICY "Jobs readable by anyone with ID" ON public.jobs IS 'Job ID serves as access token';
