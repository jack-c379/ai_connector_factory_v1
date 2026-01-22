'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  AlertCircle,
  CheckCircle,
  Loader2,
  AlertTriangle,
  RefreshCw,
  Play,
  FileText,
  Search,
  Shield,
  ChevronRight,
} from 'lucide-react';
import { useJobOrchestration } from '@/lib/hooks/useJobOrchestration';
import { DocumentPreview } from '@/components/DocumentPreview';
import { ErrorFeedback, QualityWarningBanner, ErrorDetails } from '@/components/ErrorFeedback';
import { cn } from '@/lib/utils';
import { AgentType } from '@/lib/types';

interface PageProps {
  params: Promise<{ jobId: string }>;
}

const STEP_LABELS: Record<string, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  extract: { label: 'Extracting Data', icon: Search },
  'generate:system_analysis': { label: 'System Analysis', icon: FileText },
  'generate:prd': { label: 'PRD Document', icon: FileText },
  'generate:tdd': { label: 'TDD Document', icon: FileText },
  verify: { label: 'Verification', icon: Shield },
};

function getStepKey(step: { step: string; agentType?: AgentType }): string {
  if (step.step === 'generate' && step.agentType) {
    return `generate:${step.agentType}`;
  }
  return step.step;
}

function getStepLabel(step: { step: string; agentType?: AgentType }): { label: string; icon: React.ComponentType<{ className?: string }> } {
  const key = getStepKey(step);
  return STEP_LABELS[key] || { label: key, icon: FileText };
}

export default function JobPage({ params }: PageProps) {
  const { jobId } = use(params);
  const {
    job,
    steps,
    currentStep,
    progress,
    isRunning,
    isComplete,
    error,
    isLoading,
    startGeneration,
    retryStep,
  } = useJobOrchestration(jobId);

  const [isStarting, setIsStarting] = useState(false);

  const handleStart = async () => {
    setIsStarting(true);
    try {
      await startGeneration();
    } finally {
      setIsStarting(false);
    }
  };

  const handleRetry = async () => {
    await retryStep();
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-12 max-w-5xl">
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="container mx-auto px-4 py-12 max-w-5xl">
        <div className="bg-red-50 rounded-lg p-6 text-center">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-3" />
          <p className="text-red-700">Job not found</p>
          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-2 text-sm text-red-600 hover:text-red-700"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  const isFailed = job.status === 'failed';
  const isPendingRetry = job.status === 'pending_retry';
  const errorMessage = typeof error === 'string'
    ? error
    : (error && typeof error === 'object' && 'message' in error)
      ? String((error as Record<string, unknown>).message)
      : '';
  const needsApiKeys = errorMessage.includes('API keys not found');

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {/* Header */}
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-700 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>

        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 mb-1">
              Document Generation
            </h1>
            <p className="text-slate-500 text-sm truncate max-w-lg">
              {job.target_url}
            </p>
            {job.platform_name && (
              <p className="text-slate-700 text-sm font-medium mt-1">
                {job.platform_name}
              </p>
            )}
          </div>

          {/* Status Badge */}
          <div
            className={cn(
              'px-3 py-1.5 rounded-full text-sm font-medium flex items-center gap-2',
              isComplete && 'bg-green-100 text-green-700',
              isFailed && 'bg-red-100 text-red-700',
              isRunning && 'bg-blue-100 text-blue-700',
              isPendingRetry && 'bg-amber-100 text-amber-700',
              job.status === 'pending' && 'bg-slate-100 text-slate-700'
            )}
          >
            {isRunning && <Loader2 className="w-4 h-4 animate-spin" />}
            {isComplete && <CheckCircle className="w-4 h-4" />}
            {isFailed && <AlertCircle className="w-4 h-4" />}
            {isPendingRetry && <AlertTriangle className="w-4 h-4" />}
            <span className="capitalize">
              {isRunning ? 'Processing' : job.status.replace(/_/g, ' ')}
            </span>
          </div>
        </div>
      </div>

      {/* Progress Steps */}
      <div className="mb-6 bg-white rounded-lg border border-slate-200 p-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Generation Progress</h2>
          <span className="text-sm font-medium text-slate-600">{progress}%</span>
        </div>

        {/* Progress Bar */}
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden mb-4">
          <div
            className={cn(
              'h-full transition-all duration-500',
              error ? 'bg-red-500' : 'bg-primary'
            )}
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Steps List */}
        <div className="space-y-2">
          {steps.map((step, index) => {
            const { label, icon: Icon } = getStepLabel(step);
            const isCurrentStep = currentStep && getStepKey(currentStep) === getStepKey(step);

            return (
              <div
                key={getStepKey(step)}
                className={cn(
                  'flex items-center gap-3 p-3 rounded-lg transition-colors',
                  step.status === 'completed' && 'bg-green-50',
                  step.status === 'running' && 'bg-blue-50',
                  step.status === 'failed' && 'bg-red-50',
                  step.status === 'pending' && 'bg-slate-50'
                )}
              >
                {/* Step Number/Status */}
                <div
                  className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0',
                    step.status === 'completed' && 'bg-green-500 text-white',
                    step.status === 'running' && 'bg-blue-500 text-white',
                    step.status === 'failed' && 'bg-red-500 text-white',
                    step.status === 'pending' && 'bg-slate-300 text-slate-600'
                  )}
                >
                  {step.status === 'completed' && <CheckCircle className="w-4 h-4" />}
                  {step.status === 'running' && <Loader2 className="w-4 h-4 animate-spin" />}
                  {step.status === 'failed' && <AlertCircle className="w-4 h-4" />}
                  {step.status === 'pending' && <span className="text-xs font-medium">{index + 1}</span>}
                </div>

                {/* Step Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-slate-500" />
                    <span
                      className={cn(
                        'font-medium',
                        step.status === 'completed' && 'text-green-700',
                        step.status === 'running' && 'text-blue-700',
                        step.status === 'failed' && 'text-red-700',
                        step.status === 'pending' && 'text-slate-500'
                      )}
                    >
                      {label}
                    </span>
                  </div>
                  {step.status === 'running' && (
                    <p className="text-xs text-blue-600 mt-0.5">Processing...</p>
                  )}
                  {step.status === 'failed' && step.error && (
                    <p className="text-xs text-red-600 mt-0.5 truncate">{step.error}</p>
                  )}
                  {step.duration_ms && (
                    <p className="text-xs text-slate-500 mt-0.5">
                      Completed in {(step.duration_ms / 1000).toFixed(1)}s
                    </p>
                  )}
                </div>

                {/* Chevron for running step */}
                {isCurrentStep && (
                  <ChevronRight className="w-5 h-5 text-blue-500 animate-pulse" />
                )}
              </div>
            );
          })}
        </div>

        {/* Action Buttons */}
        {(error || isPendingRetry || job.status === 'pending') && !isRunning && (
          <div className="mt-4 flex justify-center gap-3">
            {needsApiKeys ? (
              <Link
                href="/"
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors text-sm font-medium"
              >
                <ArrowLeft className="w-4 h-4" />
                Enter API Keys
              </Link>
            ) : (
              <button
                onClick={error ? handleRetry : handleStart}
                disabled={isStarting || isRunning}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors text-sm font-medium disabled:opacity-50"
              >
                {isStarting || isRunning ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing...
                  </>
                ) : error ? (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    Retry
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    Start Generation
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {/* Error Message */}
        {error && !needsApiKeys && (
          <div className="mt-4 p-3 bg-red-50 rounded-lg border border-red-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          </div>
        )}
      </div>

      {/* Error Details (for failed jobs) */}
      {isFailed && job.error_details && (
        <div className="mb-6">
          <ErrorFeedback
            error={{
              error: true,
              code: (job.error_details as { errorCode?: string }).errorCode || 'UNKNOWN_ERROR',
              message: job.error_message || undefined,
              userMessage: job.error_message || 'Generation failed',
              suggestions: (job.error_details as { suggestions?: string[] }).suggestions,
              contentQuality: (job.error_details as { contentQuality?: ErrorDetails['contentQuality'] }).contentQuality,
            }}
          />
        </div>
      )}

      {/* Quality Warning for completed jobs with low quality */}
      {isComplete && job.error_details && (job.error_details as { type?: string }).type === 'warning' && (
        <QualityWarningBanner
          contentQuality={(job.error_details as { contentQuality?: ErrorDetails['contentQuality'] }).contentQuality}
          className="mb-6"
        />
      )}

      {/* Document Preview */}
      {(job.system_analysis_result || job.prd_result || job.tdd_result) && (
        <div className="bg-white rounded-lg border border-slate-200 p-4">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Generated Documents</h2>
          <DocumentPreview
            results={{
              system_analysis: job.system_analysis_result,
              prd: job.prd_result,
              tdd: job.tdd_result,
            }}
          />
        </div>
      )}

      {/* Stats for completed jobs */}
      {isComplete && (
        <div className="mt-4 p-4 bg-slate-50 rounded-lg">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-slate-500">Total Tokens</span>
              <p className="font-medium text-slate-900">
                {job.total_tokens?.toLocaleString() || '—'}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Duration</span>
              <p className="font-medium text-slate-900">
                {job.duration_ms ? `${(job.duration_ms / 1000).toFixed(1)}s` : '—'}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Quality Score</span>
              <p className="font-medium text-slate-900">
                {job.quality_score ? `${job.quality_score}/100` : '—'}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Verification</span>
              <p className="font-medium text-slate-900 capitalize">
                {job.verification_status || 'Skipped'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
