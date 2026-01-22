-- Create cached_extractions table for URL content caching
CREATE TABLE public.cached_extractions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- URL identification
    url TEXT NOT NULL,
    url_hash TEXT NOT NULL GENERATED ALWAYS AS (encode(sha256(url::bytea), 'hex')) STORED,

    -- Raw extracted content (from scraper)
    raw_content JSONB,

    -- Structured extracted content (from Groq)
    structured_data JSONB,

    -- Metadata
    scraped_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),

    -- Content hash for change detection
    content_hash TEXT,

    UNIQUE(url_hash)
);

-- Index for URL lookups
CREATE INDEX idx_cached_extractions_url_hash ON public.cached_extractions(url_hash);
CREATE INDEX idx_cached_extractions_expires ON public.cached_extractions(expires_at);

-- Cleanup function for expired cache
CREATE OR REPLACE FUNCTION cleanup_expired_cache()
RETURNS void AS $$
BEGIN
    DELETE FROM public.cached_extractions WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- Comments
COMMENT ON TABLE public.cached_extractions IS 'Caches URL content to avoid redundant scraping (7-day TTL)';
COMMENT ON COLUMN public.cached_extractions.raw_content IS 'Raw HTML extraction result from scraper';
COMMENT ON COLUMN public.cached_extractions.structured_data IS 'Groq-processed structured data';
