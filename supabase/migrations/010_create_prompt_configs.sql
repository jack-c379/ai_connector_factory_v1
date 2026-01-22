-- Migration: Create prompt_configs table
-- Description: Stores custom prompt configurations for iterative prompt tuning

-- Create prompt_configs table
CREATE TABLE IF NOT EXISTS public.prompt_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Configuration identity
  name TEXT NOT NULL,                              -- Config name (e.g., "HubSpot Custom", "Database Connectors")
  description TEXT,                                -- Optional description of what this config does

  -- Targeting
  agent_type TEXT NOT NULL,                        -- system_analysis, prd, tdd, rud
  section_id TEXT,                                 -- Specific section (null = applies to all sections of agent)

  -- Prompt customization
  custom_prompt TEXT,                              -- Full prompt override (replaces default entirely)
  prompt_additions TEXT,                           -- Text to append to default prompt
  prompt_prefix TEXT,                              -- Text to prepend to default prompt

  -- LLM parameters
  llm_parameters JSONB DEFAULT '{}',               -- temperature, max_tokens, top_p, etc.

  -- Status
  is_active BOOLEAN DEFAULT true,                  -- Whether this config is enabled
  is_default BOOLEAN DEFAULT false,                -- Whether this is the default config for agent/section

  -- Metadata
  created_by TEXT,                                 -- User identifier (for future auth)
  tags TEXT[] DEFAULT '{}',                        -- Tags for organization (e.g., ['database', 'jdbc'])

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- Constraints
  CONSTRAINT valid_agent_type CHECK (agent_type IN ('system_analysis', 'prd', 'tdd', 'rud', 'verification')),
  CONSTRAINT prompt_has_customization CHECK (
    custom_prompt IS NOT NULL OR
    prompt_additions IS NOT NULL OR
    prompt_prefix IS NOT NULL OR
    llm_parameters != '{}'::jsonb
  )
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_prompt_configs_agent_type ON public.prompt_configs(agent_type);
CREATE INDEX IF NOT EXISTS idx_prompt_configs_section_id ON public.prompt_configs(section_id);
CREATE INDEX IF NOT EXISTS idx_prompt_configs_is_active ON public.prompt_configs(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_prompt_configs_is_default ON public.prompt_configs(is_default) WHERE is_default = true;
CREATE INDEX IF NOT EXISTS idx_prompt_configs_tags ON public.prompt_configs USING GIN(tags);

-- Unique constraint: only one default per agent/section combination
CREATE UNIQUE INDEX IF NOT EXISTS idx_prompt_configs_unique_default
  ON public.prompt_configs(agent_type, COALESCE(section_id, ''))
  WHERE is_default = true;

-- Enable RLS
ALTER TABLE public.prompt_configs ENABLE ROW LEVEL SECURITY;

-- RLS Policies (allow all operations for now - no auth)
CREATE POLICY "Allow all inserts on prompt_configs"
  ON public.prompt_configs
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Allow all selects on prompt_configs"
  ON public.prompt_configs
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow all updates on prompt_configs"
  ON public.prompt_configs
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow all deletes on prompt_configs"
  ON public.prompt_configs
  FOR DELETE
  TO anon, authenticated
  USING (true);

-- Add updated_at trigger
CREATE OR REPLACE FUNCTION update_prompt_configs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER prompt_configs_updated_at
  BEFORE UPDATE ON public.prompt_configs
  FOR EACH ROW
  EXECUTE FUNCTION update_prompt_configs_updated_at();

-- Add comment
COMMENT ON TABLE public.prompt_configs IS 'Stores custom prompt configurations for iterative prompt tuning without code changes';
COMMENT ON COLUMN public.prompt_configs.custom_prompt IS 'Full prompt override - replaces the default prompt entirely';
COMMENT ON COLUMN public.prompt_configs.prompt_additions IS 'Text appended to the end of the default prompt';
COMMENT ON COLUMN public.prompt_configs.prompt_prefix IS 'Text prepended to the beginning of the default prompt';
COMMENT ON COLUMN public.prompt_configs.llm_parameters IS 'JSON object with LLM params like {temperature: 0.7, max_tokens: 4096}';
