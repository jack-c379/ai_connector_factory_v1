// Prompt Configuration Service
// Loads and applies custom prompt configurations from database

import { SupabaseClient } from 'npm:@supabase/supabase-js@2.47.12';

export interface PromptConfig {
  id: string;
  name: string;
  description?: string;
  agent_type: string;
  section_id?: string;
  custom_prompt?: string;
  prompt_additions?: string;
  prompt_prefix?: string;
  llm_parameters: {
    temperature?: number;
    max_tokens?: number;
    top_p?: number;
  };
  is_active: boolean;
  is_default: boolean;
  tags: string[];
}

export interface AppliedPrompt {
  prompt: string;
  llmParameters?: PromptConfig['llm_parameters'];
}

export class PromptConfigService {
  private supabase: SupabaseClient;
  private configCache: Map<string, PromptConfig[]> = new Map();

  constructor(supabase: SupabaseClient) {
    this.supabase = supabase;
  }

  /**
   * Load a specific prompt config by ID
   */
  async getConfigById(configId: string): Promise<PromptConfig | null> {
    try {
      const { data, error } = await this.supabase
        .from('prompt_configs')
        .select('*')
        .eq('id', configId)
        .eq('is_active', true)
        .single();

      if (error) {
        console.error('Failed to load prompt config:', error);
        return null;
      }

      return data as PromptConfig;
    } catch (error) {
      console.error('Error loading prompt config:', error);
      return null;
    }
  }

  /**
   * Load all configs for an agent type
   */
  async getConfigsForAgent(agentType: string): Promise<PromptConfig[]> {
    // Check cache first
    if (this.configCache.has(agentType)) {
      return this.configCache.get(agentType)!;
    }

    try {
      const { data, error } = await this.supabase
        .from('prompt_configs')
        .select('*')
        .eq('agent_type', agentType)
        .eq('is_active', true);

      if (error) {
        console.error('Failed to load prompt configs:', error);
        return [];
      }

      const configs = (data || []) as PromptConfig[];
      this.configCache.set(agentType, configs);
      return configs;
    } catch (error) {
      console.error('Error loading prompt configs:', error);
      return [];
    }
  }

  /**
   * Get config for a specific section (or agent-level default)
   */
  async getConfigForSection(
    agentType: string,
    sectionId: string,
    specificConfigId?: string
  ): Promise<PromptConfig | null> {
    // If a specific config ID is provided, use that
    if (specificConfigId) {
      const config = await this.getConfigById(specificConfigId);
      if (config) {
        // Verify it applies to this agent/section
        if (config.agent_type === agentType) {
          // If section-specific, must match section
          if (!config.section_id || config.section_id === sectionId) {
            return config;
          }
        }
      }
      // Specific config not found or doesn't apply, fall through to defaults
    }

    // Load all configs for this agent
    const configs = await this.getConfigsForAgent(agentType);

    // First, look for section-specific config
    const sectionConfig = configs.find(
      c => c.section_id === sectionId && c.is_active
    );
    if (sectionConfig) {
      return sectionConfig;
    }

    // Then look for agent-level default
    const agentDefault = configs.find(
      c => !c.section_id && c.is_default && c.is_active
    );
    if (agentDefault) {
      return agentDefault;
    }

    return null;
  }

  /**
   * Apply custom config to a default prompt
   * Returns the final prompt to use
   */
  applyConfig(defaultPrompt: string, config: PromptConfig | null): AppliedPrompt {
    if (!config) {
      return { prompt: defaultPrompt };
    }

    let finalPrompt = defaultPrompt;

    // Full override - replace entire prompt
    if (config.custom_prompt && config.custom_prompt.trim()) {
      finalPrompt = config.custom_prompt;
    } else {
      // Apply prefix if provided
      if (config.prompt_prefix && config.prompt_prefix.trim()) {
        finalPrompt = `${config.prompt_prefix.trim()}\n\n${finalPrompt}`;
      }

      // Apply additions if provided
      if (config.prompt_additions && config.prompt_additions.trim()) {
        finalPrompt = `${finalPrompt}\n\n## Additional Instructions\n${config.prompt_additions.trim()}`;
      }
    }

    return {
      prompt: finalPrompt,
      llmParameters: config.llm_parameters,
    };
  }

  /**
   * Clear the config cache
   */
  clearCache(): void {
    this.configCache.clear();
  }
}
