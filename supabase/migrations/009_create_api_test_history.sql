-- Migration: Create api_test_history table
-- Description: Stores API test execution history for the API Tester feature

-- Create api_test_history table
CREATE TABLE IF NOT EXISTS public.api_test_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID REFERENCES public.jobs(id) ON DELETE CASCADE,

  -- Request details
  method TEXT NOT NULL,
  url TEXT NOT NULL,
  headers JSONB DEFAULT '{}',
  body TEXT,

  -- Response details
  status_code INTEGER,
  response_headers JSONB,
  response_body TEXT,
  response_time_ms INTEGER,

  -- Metadata
  code_snippet TEXT,           -- Original code that was tested
  section_id TEXT,             -- Which section it came from
  success BOOLEAN,
  error_message TEXT,

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_api_test_history_job_id ON public.api_test_history(job_id);
CREATE INDEX IF NOT EXISTS idx_api_test_history_created_at ON public.api_test_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_api_test_history_url ON public.api_test_history(url);

-- Enable RLS
ALTER TABLE public.api_test_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies (allow all operations for now - no auth)
CREATE POLICY "Allow all inserts on api_test_history"
  ON public.api_test_history
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Allow all selects on api_test_history"
  ON public.api_test_history
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow all updates on api_test_history"
  ON public.api_test_history
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow all deletes on api_test_history"
  ON public.api_test_history
  FOR DELETE
  TO anon, authenticated
  USING (true);

-- Add comment
COMMENT ON TABLE public.api_test_history IS 'Stores API test execution history for the integrated API Tester feature';
