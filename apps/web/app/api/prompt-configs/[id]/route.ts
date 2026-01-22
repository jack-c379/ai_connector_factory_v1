import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

interface RouteContext {
  params: Promise<{ id: string }>;
}

// GET - Get a single prompt config
export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;
    const supabase = await createServerSupabaseClient();

    const { data, error } = await supabase
      .from('prompt_configs')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { message: 'Prompt config not found' },
          { status: 404 }
        );
      }
      console.error('Failed to fetch prompt config:', error);
      return NextResponse.json(
        { message: 'Failed to fetch prompt config' },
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

// PUT - Update a prompt config
export async function PUT(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;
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
      is_active,
      is_default,
      tags,
    } = body;

    const supabase = await createServerSupabaseClient();

    // Build update object with only provided fields
    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (agent_type !== undefined) updateData.agent_type = agent_type;
    if (section_id !== undefined) updateData.section_id = section_id || null;
    if (custom_prompt !== undefined) updateData.custom_prompt = custom_prompt || null;
    if (prompt_additions !== undefined) updateData.prompt_additions = prompt_additions || null;
    if (prompt_prefix !== undefined) updateData.prompt_prefix = prompt_prefix || null;
    if (llm_parameters !== undefined) updateData.llm_parameters = llm_parameters;
    if (is_active !== undefined) updateData.is_active = is_active;
    if (is_default !== undefined) updateData.is_default = is_default;
    if (tags !== undefined) updateData.tags = tags;

    // If setting as default, unset other defaults first
    if (is_default === true && agent_type) {
      await supabase
        .from('prompt_configs')
        .update({ is_default: false })
        .eq('agent_type', agent_type)
        .neq('id', id);
    }

    const { data, error } = await supabase
      .from('prompt_configs')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { message: 'Prompt config not found' },
          { status: 404 }
        );
      }
      console.error('Failed to update prompt config:', error);
      return NextResponse.json(
        { message: 'Failed to update prompt config', error: error.message },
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

// DELETE - Delete a prompt config
export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;
    const supabase = await createServerSupabaseClient();

    const { error } = await supabase
      .from('prompt_configs')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Failed to delete prompt config:', error);
      return NextResponse.json(
        { message: 'Failed to delete prompt config' },
        { status: 500 }
      );
    }

    return NextResponse.json({ message: 'Deleted successfully' });
  } catch (error) {
    console.error('API error:', error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
