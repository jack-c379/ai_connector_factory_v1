'use client';

import { AlertCircle, AlertTriangle, Info, Lightbulb, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ErrorDetails {
  error?: boolean;
  code?: string;
  message?: string;
  userMessage?: string;
  suggestions?: string[];
  contentQuality?: {
    overallScore: number;
    isApiDocumentation: boolean;
    contentType: string;
    warnings: string[];
    suggestions: string[];
  };
}

interface ErrorFeedbackProps {
  error: ErrorDetails;
  className?: string;
}

const ERROR_ICONS: Record<string, typeof AlertCircle> = {
  INVALID_URL: AlertCircle,
  URL_NOT_REACHABLE: AlertCircle,
  URL_NOT_API_DOCS: AlertTriangle,
  INSUFFICIENT_API_DATA: AlertTriangle,
  MARKETING_PAGE_DETECTED: AlertTriangle,
  INVALID_ANTHROPIC_KEY: AlertCircle,
  INVALID_GROQ_KEY: AlertCircle,
  GENERATION_TIMEOUT: AlertCircle,
  LLM_API_ERROR: AlertCircle,
  UNKNOWN_ERROR: AlertCircle,
};

const ERROR_COLORS: Record<string, string> = {
  INVALID_URL: 'bg-red-50 border-red-200 text-red-800',
  URL_NOT_REACHABLE: 'bg-red-50 border-red-200 text-red-800',
  URL_NOT_API_DOCS: 'bg-amber-50 border-amber-200 text-amber-800',
  INSUFFICIENT_API_DATA: 'bg-amber-50 border-amber-200 text-amber-800',
  MARKETING_PAGE_DETECTED: 'bg-amber-50 border-amber-200 text-amber-800',
  INVALID_ANTHROPIC_KEY: 'bg-red-50 border-red-200 text-red-800',
  INVALID_GROQ_KEY: 'bg-red-50 border-red-200 text-red-800',
  GENERATION_TIMEOUT: 'bg-orange-50 border-orange-200 text-orange-800',
  LLM_API_ERROR: 'bg-red-50 border-red-200 text-red-800',
  UNKNOWN_ERROR: 'bg-red-50 border-red-200 text-red-800',
};

// Example API documentation URLs for user guidance
const EXAMPLE_URLS = [
  { name: 'Stripe API', url: 'https://stripe.com/docs/api' },
  { name: 'GitHub API', url: 'https://docs.github.com/en/rest' },
  { name: 'Twilio API', url: 'https://www.twilio.com/docs/usage/api' },
];

export function ErrorFeedback({ error, className }: ErrorFeedbackProps) {
  const errorCode = error.code || 'UNKNOWN_ERROR';
  const Icon = ERROR_ICONS[errorCode] || AlertCircle;
  const colorClass = ERROR_COLORS[errorCode] || ERROR_COLORS.UNKNOWN_ERROR;

  const isMarketingError = errorCode === 'MARKETING_PAGE_DETECTED';
  const isApiKeyError = errorCode.includes('API_KEY') || errorCode.includes('ANTHROPIC') || errorCode.includes('GROQ');

  return (
    <div className={cn('rounded-lg border p-4', colorClass, className)}>
      {/* Header */}
      <div className="flex items-start gap-3">
        <Icon className="w-5 h-5 flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm">
            {error.userMessage || 'An error occurred'}
          </h3>
          {error.message && error.message !== error.userMessage && (
            <p className="text-xs opacity-75 mt-1 font-mono">
              {error.message}
            </p>
          )}
        </div>
      </div>

      {/* Content Quality Info */}
      {error.contentQuality && (
        <div className="mt-3 pt-3 border-t border-current/10">
          <div className="flex items-center gap-2 text-xs font-medium mb-2">
            <Info className="w-4 h-4" />
            Content Analysis
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="opacity-75">Quality Score:</span>{' '}
              <span className="font-semibold">{error.contentQuality.overallScore}/100</span>
            </div>
            <div>
              <span className="opacity-75">Content Type:</span>{' '}
              <span className="font-semibold capitalize">
                {error.contentQuality.contentType.replace('_', ' ')}
              </span>
            </div>
          </div>
          {error.contentQuality.warnings.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs">
              {error.contentQuality.warnings.map((warning, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                  {warning}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Suggestions */}
      {error.suggestions && error.suggestions.length > 0 && (
        <div className="mt-3 pt-3 border-t border-current/10">
          <div className="flex items-center gap-2 text-xs font-medium mb-2">
            <Lightbulb className="w-4 h-4" />
            Suggestions
          </div>
          <ul className="space-y-1.5 text-xs">
            {error.suggestions.map((suggestion, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="opacity-50">{i + 1}.</span>
                {suggestion}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Example URLs for marketing page errors */}
      {isMarketingError && (
        <div className="mt-3 pt-3 border-t border-current/10">
          <div className="flex items-center gap-2 text-xs font-medium mb-2">
            <ExternalLink className="w-4 h-4" />
            Example API Documentation URLs
          </div>
          <ul className="space-y-1 text-xs">
            {EXAMPLE_URLS.map((example, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="opacity-50">-</span>
                <span className="font-medium">{example.name}:</span>
                <code className="bg-current/5 px-1 rounded text-[10px]">
                  {example.url}
                </code>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* API Key Help */}
      {isApiKeyError && (
        <div className="mt-3 pt-3 border-t border-current/10">
          <div className="flex items-center gap-2 text-xs font-medium mb-2">
            <Info className="w-4 h-4" />
            Where to get API keys
          </div>
          <ul className="space-y-1 text-xs">
            <li className="flex items-center gap-2">
              <span className="opacity-50">-</span>
              <span className="font-medium">Anthropic:</span>
              <a
                href="https://console.anthropic.com"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:no-underline"
              >
                console.anthropic.com
              </a>
            </li>
            <li className="flex items-center gap-2">
              <span className="opacity-50">-</span>
              <span className="font-medium">Groq:</span>
              <a
                href="https://console.groq.com"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:no-underline"
              >
                console.groq.com
              </a>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}

// Warning banner for low quality content
export function QualityWarningBanner({
  contentQuality,
  className,
}: {
  contentQuality: ErrorDetails['contentQuality'];
  className?: string;
}) {
  if (!contentQuality || contentQuality.overallScore >= 50) return null;

  return (
    <div className={cn('bg-amber-50 border border-amber-200 rounded-lg p-3', className)}>
      <div className="flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-amber-800">
          <p className="font-medium">Limited API information detected</p>
          <p className="text-xs mt-1 opacity-75">
            Quality score: {contentQuality.overallScore}/100. Results may be incomplete or contain inferred information.
          </p>
          {contentQuality.suggestions.length > 0 && (
            <p className="text-xs mt-1">
              <span className="font-medium">Tip:</span> {contentQuality.suggestions[0]}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
