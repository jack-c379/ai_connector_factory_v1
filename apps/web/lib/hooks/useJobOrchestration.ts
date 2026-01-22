'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Job, AgentType } from '@/lib/types';

interface OrchestrationStep {
  step: 'extract' | 'generate' | 'verify';
  agentType?: AgentType;
  status: 'pending' | 'running' | 'completed' | 'failed';
  duration_ms?: number;
  error?: string;
}

// Section counts per agent (must match edge function agent definitions)
const AGENT_SECTION_COUNTS: Record<AgentType, number> = {
  system_analysis: 10,  // 10 sections
  prd: 12,              // 12 sections: executive_summary, problem_statement, goals_objectives, competitive_landscape, user_stories, functional_requirements, technical_requirements, api_integration, assumptions_dependencies, success_metrics, timeline, risks
  tdd: 13,              // 13 sections: authentication, supported_objects, fetching_methods, data_type_mapping, rate_limits, error_handling, batching_strategies, implementation_approach, partitioning_strategy, open_questions, architecture_overview, tdd_assumptions_dependencies, ddl_handling
  rud: 8,
  verification: 1,
};

interface OrchestrationState {
  job: Job | null;
  steps: OrchestrationStep[];
  currentStep: OrchestrationStep | null;
  progress: number;
  isRunning: boolean;
  isComplete: boolean;
  error: string | null;
}

interface UseJobOrchestrationReturn extends OrchestrationState {
  isLoading: boolean;
  startGeneration: () => Promise<void>;
  retryStep: () => Promise<void>;
  refetch: () => Promise<void>;
}

export function useJobOrchestration(jobId: string): UseJobOrchestrationReturn {
  const [state, setState] = useState<OrchestrationState>({
    job: null,
    steps: [],
    currentStep: null,
    progress: 0,
    isRunning: false,
    isComplete: false,
    error: null,
  });
  const [isLoading, setIsLoading] = useState(true);
  const isRunningRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Fetch current job state
  const fetchJob = useCallback(async () => {
    const supabase = createClient();
    const { data: jobData, error: jobError } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', jobId)
      .single();

    if (jobError) throw new Error(jobError.message);
    return jobData as Job;
  }, [jobId]);

  // Helper to check if an agent's result is fully complete (all sections generated)
  const isAgentComplete = useCallback((job: Job, agent: AgentType): boolean => {
    const resultKey = `${agent}_result` as keyof Job;
    const result = job[resultKey] as {
      sections?: unknown[];
      isComplete?: boolean;
      completedSections?: number;
      totalSections?: number;
    } | null;

    if (!result) return false;

    // Check if explicitly marked complete
    if (result.isComplete) return true;

    // Check section counts
    const completed = result.sections?.length || result.completedSections || 0;
    const total = result.totalSections || AGENT_SECTION_COUNTS[agent];
    return completed >= total;
  }, []);

  // Build steps from job state
  const buildSteps = useCallback((job: Job): OrchestrationStep[] => {
    const documentTypes = job.document_types as AgentType[];
    const generationAgents = documentTypes.filter(t => t !== 'verification');
    const steps: OrchestrationStep[] = [];

    // Extraction step
    steps.push({
      step: 'extract',
      status: job.extracted_data ? 'completed' : 'pending',
    });

    // Generation steps for each agent - check if FULLY complete, not just if result exists
    for (const agent of generationAgents) {
      const isComplete = isAgentComplete(job, agent);
      const resultKey = `${agent}_result` as keyof Job;
      const hasPartialResult = !!job[resultKey];

      // If has result but not complete, it's currently running
      // If no result, it's pending
      // If complete, it's completed
      let status: 'pending' | 'running' | 'completed' = 'pending';
      if (isComplete) {
        status = 'completed';
      } else if (hasPartialResult) {
        status = 'running'; // Partial result means it's in progress
      }

      steps.push({
        step: 'generate',
        agentType: agent,
        status,
      });
    }

    // Verification step (optional)
    if (documentTypes.includes('verification' as AgentType)) {
      steps.push({
        step: 'verify',
        agentType: 'verification' as AgentType,
        status: job.verification_result ? 'completed' : 'pending',
      });
    }

    return steps;
  }, [isAgentComplete]);

  // Calculate progress from steps
  const calculateProgress = useCallback((steps: OrchestrationStep[]): number => {
    if (steps.length === 0) return 0;
    const completed = steps.filter(s => s.status === 'completed').length;
    return Math.round((completed / steps.length) * 100);
  }, []);

  // Initial load
  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const job = await fetchJob();
      const steps = buildSteps(job);
      const progress = calculateProgress(steps);
      const isComplete = job.status === 'completed' || job.status === 'completed_with_warnings';
      const currentStep = steps.find(s => s.status === 'running') || null;

      setState(prev => ({
        ...prev,
        job,
        steps,
        currentStep,
        progress,
        isComplete,
        error: job.error_message || null,
      }));
    } catch (err) {
      setState(prev => ({
        ...prev,
        error: err instanceof Error ? err.message : 'Failed to fetch job',
      }));
    } finally {
      setIsLoading(false);
    }
  }, [fetchJob, buildSteps, calculateProgress]);

  // Execute a single orchestration step
  const executeStep = useCallback(async (apiKeys: { anthropic: string; groq: string }) => {
    const response = await fetch(`/api/jobs/${jobId}/orchestrate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKeys, step: 'auto' }),
      signal: abortControllerRef.current?.signal,
    });

    const result = await response.json();
    return result;
  }, [jobId]);

  // Start generation process
  const startGeneration = useCallback(async () => {
    if (isRunningRef.current) return;

    // Get API keys from sessionStorage
    const anthropicKey = sessionStorage.getItem('anthropic_key');
    const groqKey = sessionStorage.getItem('groq_key');

    if (!anthropicKey || !groqKey) {
      setState(prev => ({
        ...prev,
        error: 'API keys not found. Please go back to home and re-enter your API keys.',
      }));
      return;
    }

    isRunningRef.current = true;
    abortControllerRef.current = new AbortController();

    setState(prev => ({ ...prev, isRunning: true, error: null }));

    try {
      // Loop until complete or error
      while (isRunningRef.current) {
        // Find current or next step to execute
        const job = await fetchJob();
        const steps = buildSteps(job);

        // First check if there's already a running step (from partial results)
        let currentStep = steps.find(s => s.status === 'running');

        // If no running step, find the first pending step
        if (!currentStep) {
          currentStep = steps.find(s => s.status === 'pending');
        }

        if (!currentStep) {
          // All steps completed
          setState(prev => ({
            ...prev,
            job,
            steps,
            progress: 100,
            isComplete: true,
            isRunning: false,
            currentStep: null,
          }));
          break;
        }

        // Update state to show current step (keep 'running' status from buildSteps or mark pending as running)
        const updatedSteps = steps.map(s =>
          s === currentStep && s.status === 'pending'
            ? { ...s, status: 'running' as const }
            : s
        );
        setState(prev => ({
          ...prev,
          job,
          steps: updatedSteps,
          currentStep: { ...currentStep, status: 'running' },
          progress: calculateProgress(updatedSteps),
        }));

        // Execute the step
        console.log(`[Orchestration] Executing step:`, currentStep);
        const result = await executeStep({ anthropic: anthropicKey, groq: groqKey });
        console.log(`[Orchestration] Step result:`, result);

        if (result.status === 'completed') {
          // All done
          const finalJob = await fetchJob();
          const finalSteps = buildSteps(finalJob);
          setState(prev => ({
            ...prev,
            job: finalJob,
            steps: finalSteps,
            progress: 100,
            isComplete: true,
            isRunning: false,
            currentStep: null,
          }));
          break;
        }

        if (result.error || result.status === 'pending_retry') {
          // Step failed - update state but allow retry
          const failedSteps = steps.map(s =>
            s === currentStep ? { ...s, status: 'failed' as const, error: result.error } : s
          );
          setState(prev => ({
            ...prev,
            steps: failedSteps,
            currentStep: { ...currentStep, status: 'failed', error: result.error },
            isRunning: false,
            error: result.error || 'Step failed - click retry to continue',
          }));
          break;
        }

        // Step completed - continue to next
        // Small delay to prevent rate limiting
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        console.log('[Orchestration] Aborted');
      } else {
        setState(prev => ({
          ...prev,
          isRunning: false,
          error: err instanceof Error ? err.message : 'Generation failed',
        }));
      }
    } finally {
      isRunningRef.current = false;
    }
  }, [fetchJob, buildSteps, calculateProgress, executeStep]);

  // Retry from current failed step
  const retryStep = useCallback(async () => {
    setState(prev => ({ ...prev, error: null }));
    await startGeneration();
  }, [startGeneration]);

  // Load initial state and set up real-time subscription
  useEffect(() => {
    refetch();

    const supabase = createClient();
    const channel = supabase
      .channel(`job:${jobId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'jobs',
          filter: `id=eq.${jobId}`,
        },
        async () => {
          // Refresh job data on any change
          if (!isRunningRef.current) {
            await refetch();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      abortControllerRef.current?.abort();
    };
  }, [jobId, refetch]);

  // Auto-start generation for pending or processing jobs
  useEffect(() => {
    // Start generation if:
    // 1. Job exists
    // 2. Job is pending OR processing (still has work to do)
    // 3. Not already running in this client
    // 4. Not already complete
    const shouldStart =
      state.job &&
      ['pending', 'processing', 'pending_retry'].includes(state.job.status) &&
      !state.isRunning &&
      !state.isComplete &&
      !isRunningRef.current;

    if (shouldStart) {
      // Small delay to ensure API keys are available
      const timer = setTimeout(() => {
        startGeneration();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [state.job, state.isRunning, state.isComplete, startGeneration]);

  return {
    ...state,
    isLoading,
    startGeneration,
    retryStep,
    refetch,
  };
}
