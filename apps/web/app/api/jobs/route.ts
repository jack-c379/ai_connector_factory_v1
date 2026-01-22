import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { GenerationRequest } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    const body: GenerationRequest = await request.json();
    const { targetUrl, documentTypes, apiKeys, options } = body;

    // Validate input
    if (!targetUrl) {
      return NextResponse.json(
        { message: 'Target URL is required' },
        { status: 400 }
      );
    }

    if (!documentTypes || documentTypes.length === 0) {
      return NextResponse.json(
        { message: 'At least one document type is required' },
        { status: 400 }
      );
    }

    if (!apiKeys?.anthropic || !apiKeys?.groq) {
      return NextResponse.json(
        { message: 'Both Anthropic and Groq API keys are required' },
        { status: 400 }
      );
    }

    // Create job in database
    const supabase = await createServerSupabaseClient();

    const { data: job, error: jobError } = await supabase
      .from('jobs')
      .insert({
        target_url: targetUrl,
        document_types: documentTypes,
        status: 'pending',
      })
      .select()
      .single();

    if (jobError) {
      console.error('Failed to create job:', jobError);
      return NextResponse.json(
        { message: 'Failed to create job' },
        { status: 500 }
      );
    }

    // Trigger Edge Function (fire and forget)
    const edgeFunctionUrl = process.env.NEXT_PUBLIC_EDGE_FUNCTION_URL ||
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1`;

    fetch(`${edgeFunctionUrl}/generate-document`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({
        jobId: job.id,
        targetUrl,
        documentTypes,
        apiKeys,
        options,
      }),
    }).catch(err => {
      console.error('Failed to trigger edge function:', err);
    });

    return NextResponse.json({
      jobId: job.id,
      status: job.status,
    });
  } catch (error) {
    console.error('API error:', error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
