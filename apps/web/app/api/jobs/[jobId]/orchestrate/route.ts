import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

type AgentType = 'system_analysis' | 'prd' | 'tdd' | 'verification';

interface OrchestrateRequest {
  apiKeys: {
    anthropic: string;
    groq: string;
  };
  step?: 'extract' | 'generate' | 'verify' | 'auto';
  agentType?: AgentType; // For generate step
}

interface EdgeFunctionResponse {
  success: boolean;
  phase?: string;
  agentType?: string;
  duration_ms?: number;
  error?: string;
  message?: string;
  // Single section mode fields
  sectionIndex?: number;
  sectionId?: string;
  sectionTitle?: string;
  completedSections?: number;
  totalSections?: number;
  isLastSection?: boolean;
  nextSectionIndex?: number | null;
}

// Section counts per agent (must match edge function agent definitions)
const AGENT_SECTION_COUNTS: Record<AgentType, number> = {
  system_analysis: 10,  // 10 sections: overview, authentication, api_architecture, api_objects, pagination, error_handling, data_types, sync_strategies, connector_design, recommendations
  prd: 12,              // 12 sections: executive_summary, problem_statement, goals_objectives, competitive_landscape, user_stories, functional_requirements, technical_requirements, api_integration, assumptions_dependencies, success_metrics, timeline, risks
  tdd: 13,              // 13 sections: authentication, supported_objects, fetching_methods, data_type_mapping, rate_limits, error_handling, batching_strategies, implementation_approach, partitioning_strategy, open_questions, architecture_overview, tdd_assumptions_dependencies, ddl_handling
  verification: 1,      // Verification is a single pass
};

async function callEdgeFunction(
  payload: Record<string, unknown>,
  timeout: number = 120000
): Promise<EdgeFunctionResponse> {
  const edgeFunctionUrl = process.env.NEXT_PUBLIC_EDGE_FUNCTION_URL ||
    `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(`${edgeFunctionUrl}/generate-document`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    return await response.json();
  } catch (error) {
    clearTimeout(timeoutId);
    if (error instanceof Error && error.name === 'AbortError') {
      return { success: false, error: 'Request timeout' };
    }
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;
    const body: OrchestrateRequest = await request.json();
    const { apiKeys, step = 'auto', agentType } = body;

    if (!apiKeys?.anthropic || !apiKeys?.groq) {
      return NextResponse.json(
        { message: 'API keys are required' },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();

    // Get current job state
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

    const documentTypes = job.document_types as AgentType[];

    // Determine what step to execute
    let nextStep: 'extract' | 'generate' | 'verify' | 'complete' = 'extract';
    let nextAgent: AgentType | null = null;

    // Helper to check if an agent's result is complete (all sections generated)
    const isAgentComplete = (agent: AgentType): boolean => {
      const resultKey = `${agent}_result` as keyof typeof job;
      const result = job[resultKey] as { sections?: unknown[]; isComplete?: boolean; completedSections?: number; totalSections?: number } | null;
      if (!result) return false;
      // Check if explicitly marked complete
      if (result.isComplete) return true;
      // Check section counts
      const completed = result.sections?.length || result.completedSections || 0;
      const total = result.totalSections || AGENT_SECTION_COUNTS[agent];
      return completed >= total;
    };

    if (step === 'auto') {
      // Auto-determine next step based on job state
      if (!job.extracted_data) {
        nextStep = 'extract';
      } else {
        // Check which agents still need to run or need more sections
        const generationAgents: AgentType[] = documentTypes.filter(t => t !== 'verification');

        for (const agent of generationAgents) {
          if (!isAgentComplete(agent)) {
            nextStep = 'generate';
            nextAgent = agent;
            break;
          }
        }

        // All agents done, check verification
        if (!nextAgent) {
          if (!job.verification_result && documentTypes.includes('verification')) {
            nextStep = 'verify';
            nextAgent = 'verification';
          } else {
            nextStep = 'complete';
          }
        }
      }
    } else if (step === 'extract') {
      nextStep = 'extract';
    } else if (step === 'generate' && agentType) {
      nextStep = 'generate';
      nextAgent = agentType;
    } else if (step === 'verify') {
      nextStep = 'verify';
      nextAgent = 'verification';
    }

    // If already complete, return status
    if (nextStep === 'complete' || job.status === 'completed') {
      // Mark as completed if not already
      if (job.status !== 'completed') {
        await supabase
          .from('jobs')
          .update({
            status: 'completed',
            completed_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', jobId);
      }

      return NextResponse.json({
        jobId,
        status: 'completed',
        phase: 'complete',
        message: 'All document generation completed',
        hasSystemAnalysis: !!job.system_analysis_result,
        hasPrd: !!job.prd_result,
        hasTdd: !!job.tdd_result,
        hasVerification: !!job.verification_result,
      });
    }

    // Execute the step
    let result: EdgeFunctionResponse;

    if (nextStep === 'extract') {
      console.log(`[Orchestrate] Running extraction for job ${jobId}`);
      result = await callEdgeFunction({
        jobId,
        targetUrl: job.target_url,
        documentTypes,
        apiKeys,
        mode: 'extract',
        options: {
          platformName: job.platform_name,
          additionalNotes: job.additional_notes,
        },
      });
    } else if (nextAgent && nextAgent !== 'verification') {
      // Use single-section mode for non-verification agents
      // Determine which section index to generate next
      const resultKey = `${nextAgent}_result` as keyof typeof job;
      const existingResult = job[resultKey] as { sections?: unknown[]; completedSections?: number } | null;
      const completedSections = existingResult?.sections?.length || existingResult?.completedSections || 0;
      const sectionIndex = completedSections; // 0-based, so completed count = next index

      console.log(`[Orchestrate] Running ${nextAgent} section ${sectionIndex} for job ${jobId}`);
      result = await callEdgeFunction({
        jobId,
        targetUrl: job.target_url,
        documentTypes,
        apiKeys,
        mode: 'generate_single_section',
        sectionConfig: {
          agentType: nextAgent,
          sectionIndex,
        },
        options: {
          enableQualityValidation: false, // Skip validation for speed in single-section mode
        },
      });
    } else {
      // Verification uses legacy mode (single pass)
      console.log(`[Orchestrate] Running verification for job ${jobId}`);
      result = await callEdgeFunction({
        jobId,
        targetUrl: job.target_url,
        documentTypes,
        apiKeys,
        mode: 'generate_section',
        sectionConfig: {
          agentType: 'verification',
        },
        options: {
          enableQualityValidation: false,
        },
      });
    }

    if (!result.success) {
      // Update job with error but don't mark as failed (can retry)
      await supabase
        .from('jobs')
        .update({
          status: 'pending_retry',
          error_message: result.error || result.message,
          updated_at: new Date().toISOString(),
        })
        .eq('id', jobId);

      return NextResponse.json({
        jobId,
        status: 'pending_retry',
        phase: nextStep,
        agentType: nextAgent,
        error: result.error || result.message,
        canRetry: true,
      }, { status: 200 }); // Return 200 so frontend can handle retry
    }

    // Get updated job state to determine progress
    const { data: updatedJob } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', jobId)
      .single();

    // Helper to check if an agent's result is complete (updated job)
    const isUpdatedAgentComplete = (agent: AgentType): boolean => {
      const resultKey = `${agent}_result` as keyof typeof updatedJob;
      const agentResult = updatedJob?.[resultKey] as { sections?: unknown[]; isComplete?: boolean; completedSections?: number; totalSections?: number } | null;
      if (!agentResult) return false;
      if (agentResult.isComplete) return true;
      const completed = agentResult.sections?.length || agentResult.completedSections || 0;
      const total = agentResult.totalSections || AGENT_SECTION_COUNTS[agent];
      return completed >= total;
    };

    // Calculate progress with section granularity
    const generationAgents: AgentType[] = documentTypes.filter(t => t !== 'verification');

    // Total sections: 1 (extract) + sum of all agent sections + 1 (verification if enabled)
    let totalSections = 1; // extraction
    for (const agent of generationAgents) {
      totalSections += AGENT_SECTION_COUNTS[agent];
    }
    if (documentTypes.includes('verification')) {
      totalSections += 1;
    }

    // Count completed sections
    let completedSections = 0;
    if (updatedJob?.extracted_data) completedSections += 1;

    for (const agent of generationAgents) {
      const resultKey = `${agent}_result` as keyof typeof updatedJob;
      const agentResult = updatedJob?.[resultKey] as { sections?: unknown[]; completedSections?: number } | null;
      if (agentResult) {
        completedSections += agentResult.sections?.length || agentResult.completedSections || 0;
      }
    }

    if (updatedJob?.verification_result) completedSections += 1;

    const progress = Math.round((completedSections / totalSections) * 100);

    // Determine next step for frontend
    let nextStepInfo: { step: string; agentType?: AgentType; sectionIndex?: number; totalSections?: number } | null = null;

    const isAllComplete = generationAgents.every(a => isUpdatedAgentComplete(a)) &&
      (!documentTypes.includes('verification') || !!updatedJob?.verification_result);

    if (!isAllComplete) {
      if (!updatedJob?.extracted_data) {
        nextStepInfo = { step: 'extract' };
      } else {
        for (const agent of generationAgents) {
          if (!isUpdatedAgentComplete(agent)) {
            const resultKey = `${agent}_result` as keyof typeof updatedJob;
            const agentResult = updatedJob?.[resultKey] as { sections?: unknown[]; completedSections?: number } | null;
            const completed = agentResult?.sections?.length || agentResult?.completedSections || 0;
            nextStepInfo = {
              step: 'generate',
              agentType: agent,
              sectionIndex: completed,
              totalSections: AGENT_SECTION_COUNTS[agent],
            };
            break;
          }
        }
        if (!nextStepInfo && !updatedJob?.verification_result && documentTypes.includes('verification')) {
          nextStepInfo = { step: 'verify', agentType: 'verification' };
        }
      }
    }

    return NextResponse.json({
      jobId,
      status: isAllComplete ? 'completed' : 'processing',
      phase: result.phase,
      agentType: result.agentType || nextAgent,
      sectionIndex: result.sectionIndex,
      sectionTitle: result.sectionTitle,
      duration_ms: result.duration_ms,
      progress,
      completedSections,
      totalSections,
      nextStep: nextStepInfo,
      hasExtractedData: !!updatedJob?.extracted_data,
      hasSystemAnalysis: isUpdatedAgentComplete('system_analysis'),
      hasPrd: isUpdatedAgentComplete('prd'),
      hasTdd: isUpdatedAgentComplete('tdd'),
      hasVerification: !!updatedJob?.verification_result,
    });

  } catch (error) {
    console.error('Orchestration error:', error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// GET endpoint to check current progress without running any step
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;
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

    const documentTypes = job.document_types as AgentType[];
    const generationAgents: AgentType[] = documentTypes.filter(t => t !== 'verification');
    const totalSteps = 1 + generationAgents.length + (documentTypes.includes('verification') ? 1 : 0);
    let completedSteps = 0;

    if (job.extracted_data) completedSteps++;
    for (const agent of generationAgents) {
      if (job[`${agent}_result`]) completedSteps++;
    }
    if (job.verification_result) completedSteps++;

    const progress = Math.round((completedSteps / totalSteps) * 100);

    // Determine next step
    let nextStep: { step: string; agentType?: AgentType } | null = null;

    if (completedSteps < totalSteps && job.status !== 'completed' && job.status !== 'failed') {
      if (!job.extracted_data) {
        nextStep = { step: 'extract' };
      } else {
        for (const agent of generationAgents) {
          if (!job[`${agent}_result`]) {
            nextStep = { step: 'generate', agentType: agent };
            break;
          }
        }
        if (!nextStep && !job.verification_result && documentTypes.includes('verification')) {
          nextStep = { step: 'verify', agentType: 'verification' };
        }
      }
    }

    return NextResponse.json({
      jobId,
      status: job.status,
      progress,
      completedSteps,
      totalSteps,
      currentAgent: job.current_agent,
      nextStep,
      hasExtractedData: !!job.extracted_data,
      hasSystemAnalysis: !!job.system_analysis_result,
      hasPrd: !!job.prd_result,
      hasTdd: !!job.tdd_result,
      hasVerification: !!job.verification_result,
      errorMessage: job.error_message,
    });

  } catch (error) {
    console.error('Progress check error:', error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
