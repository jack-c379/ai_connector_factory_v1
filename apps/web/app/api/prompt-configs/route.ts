import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export interface PromptConfig {
  id: string;
  name: string;
  description?: string;
  agent_type: string;
  section_id?: string;
  custom_prompt?: string;
  prompt_additions?: string;
  prompt_prefix?: string;
  llm_parameters: Record<string, unknown>;
  is_active: boolean;
  is_default: boolean;
  created_by?: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

// GET - List all prompt configs
export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);

    let query = supabase
      .from('prompt_configs')
      .select('*')
      .order('created_at', { ascending: false });

    // Optional filters
    const agentType = searchParams.get('agent_type');
    if (agentType) {
      query = query.eq('agent_type', agentType);
    }

    const isActive = searchParams.get('is_active');
    if (isActive !== null) {
      query = query.eq('is_active', isActive === 'true');
    }

    const { data, error } = await query;

    if (error) {
      console.error('Failed to fetch prompt configs:', error);
      return NextResponse.json(
        { message: 'Failed to fetch prompt configs' },
        { status: 500 }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('API error:', error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST - Create a new prompt config
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      name,
      description,
      agent_type,
      section_id,
      custom_prompt,
      prompt_additions,
      prompt_prefix,
      llm_parameters,
      is_active = true,
      is_default = false,
      tags = [],
    } = body;

    // Validate required fields
    if (!name) {
      return NextResponse.json(
        { message: 'Name is required' },
        { status: 400 }
      );
    }

    if (!agent_type) {
      return NextResponse.json(
        { message: 'Agent type is required' },
        { status: 400 }
      );
    }

    // Must have at least one customization
    if (!custom_prompt && !prompt_additions && !prompt_prefix && (!llm_parameters || Object.keys(llm_parameters).length === 0)) {
      return NextResponse.json(
        { message: 'At least one customization (custom_prompt, prompt_additions, prompt_prefix, or llm_parameters) is required' },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();

    // If setting as default, unset other defaults for same agent/section
    if (is_default) {
      await supabase
        .from('prompt_configs')
        .update({ is_default: false })
        .eq('agent_type', agent_type)
        .eq('section_id', section_id || '');
    }

    const { data, error } = await supabase
      .from('prompt_configs')
      .insert({
        name,
        description,
        agent_type,
        section_id: section_id || null,
        custom_prompt: custom_prompt || null,
        prompt_additions: prompt_additions || null,
        prompt_prefix: prompt_prefix || null,
        llm_parameters: llm_parameters || {},
        is_active,
        is_default,
        tags,
      })
      .select()
      .single();

    if (error) {
      console.error('Failed to create prompt config:', error);
      return NextResponse.json(
        { message: 'Failed to create prompt config', error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error('API error:', error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
