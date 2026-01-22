'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Job, JobProgress, AgentType } from '@/lib/types';

interface UseJobProgressReturn {
  job: Job | null;
  progress: JobProgress[];
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useJobProgress(jobId: string): UseJobProgressReturn {
  const [job, setJob] = useState<Job | null>(null);
  const [progress, setProgress] = useState<JobProgress[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    const supabase = createClient();

    try {
      // Fetch job
      const { data: jobData, error: jobError } = await supabase
        .from('jobs')
        .select('*')
        .eq('id', jobId)
        .single();

      if (jobError) throw jobError;
      setJob(jobData);

      // Fetch progress
      const { data: progressData, error: progressError } = await supabase
        .from('job_progress')
        .select('*')
        .eq('job_id', jobId)
        .order('section_order', { ascending: true });

      if (progressError) throw progressError;
      setProgress(progressData || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch job data');
    } finally {
      setIsLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    fetchData();

    // Subscribe to real-time updates
    const supabase = createClient();

    // Job status changes
    const jobChannel = supabase
      .channel(`job:${jobId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'jobs',
          filter: `id=eq.${jobId}`,
        },
        (payload) => {
          if (payload.new) {
            setJob(payload.new as Job);
          }
        }
      )
      .subscribe();

    // Progress updates
    const progressChannel = supabase
      .channel(`progress:${jobId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'job_progress',
          filter: `job_id=eq.${jobId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setProgress(prev => {
              const existing = prev.find(p => p.id === (payload.new as JobProgress).id);
              if (existing) return prev;
              return [...prev, payload.new as JobProgress].sort(
                (a, b) => a.section_order - b.section_order
              );
            });
          } else if (payload.eventType === 'UPDATE') {
            setProgress(prev =>
              prev.map(p =>
                p.id === (payload.new as JobProgress).id ? (payload.new as JobProgress) : p
              )
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(jobChannel);
      supabase.removeChannel(progressChannel);
    };
  }, [jobId, fetchData]);

  return { job, progress, isLoading, error, refetch: fetchData };
}

// Helper to group progress by agent
export function groupProgressByAgent(progress: JobProgress[]): Record<AgentType, JobProgress[]> {
  return progress.reduce(
    (acc, p) => {
      if (!acc[p.agent_type]) {
        acc[p.agent_type] = [];
      }
      acc[p.agent_type].push(p);
      return acc;
    },
    {} as Record<AgentType, JobProgress[]>
  );
}

// Calculate completion percentage
export function calculateProgress(progress: JobProgress[]): number {
  if (progress.length === 0) return 0;
  const completed = progress.filter(p => p.status === 'completed').length;
  return Math.round((completed / progress.length) * 100);
}
