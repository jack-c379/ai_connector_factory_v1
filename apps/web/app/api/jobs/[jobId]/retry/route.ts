import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

interface RetryRequest {
  apiKeys: {
    anthropic: string;
    groq: string;
  };
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;
    const body: RetryRequest = await request.json();
    const { apiKeys } = body;

    if (!apiKeys?.anthropic || !apiKeys?.groq) {
      return NextResponse.json(
        { message: 'API keys are required to retry' },
        { status: 400 }
      );
    }

    // Get job from database
    const supabase = await createServerSupabaseClient();

    const { data: job, error: jobError } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', jobId)
      .single();

    if (jobError || !job) {
      return NextResponse.json(
        { message: 'Job not found' },
        { status: 404 }
      );
    }

    // Check if job can be retried
    const retryableStatuses = ['pending_retry', 'failed', 'processing'];
    if (!retryableStatuses.includes(job.status)) {
      return NextResponse.json(
        {
          message: `Job cannot be retried. Current status: ${job.status}`,
          canRetry: false,
        },
        { status: 400 }
      );
    }

    // Update job status back to processing
    await supabase
      .from('jobs')
      .update({
        status: 'processing',
        updated_at: new Date().toISOString(),
        error_message: null,
      })
      .eq('id', jobId);

    // Trigger Edge Function with resume option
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
        targetUrl: job.target_url,
        documentTypes: job.document_types,
        apiKeys,
        options: {
          platformName: job.platform_name,
          additionalNotes: job.additional_notes,
          resumeJob: true, // Signal to resume from checkpoint
        },
      }),
    }).catch(err => {
      console.error('Failed to trigger edge function:', err);
    });

    return NextResponse.json({
      jobId: job.id,
      status: 'processing',
      message: 'Job retry initiated',
      resuming: true,
    });
  } catch (error) {
    console.error('Retry API error:', error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
