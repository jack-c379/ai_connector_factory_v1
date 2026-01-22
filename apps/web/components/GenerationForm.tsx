'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, FileText, Code, BookOpen, AlertTriangle, Info, Settings2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AgentType, AGENT_LABELS } from '@/lib/types';
import { ErrorFeedback, ErrorDetails } from '@/components/ErrorFeedback';

interface PromptConfig {
  id: string;
  name: string;
  description?: string;
  agent_type: string;
  is_active: boolean;
}

interface FormData {
  targetUrl: string;
  additionalUrls: string;
  keywords: string;
  documentTypes: AgentType[];
  anthropicKey: string;
  groqKey: string;
  platformName: string;
  additionalNotes: string;
  promptConfigId: string;
}

const DOCUMENT_OPTIONS: { type: AgentType; icon: typeof FileText; description: string }[] = [
  {
    type: 'system_analysis',
    icon: BookOpen,
    description: 'Technical documentation with auth, API functions, and integration details',
  },
  {
    type: 'prd',
    icon: FileText,
    description: 'Product requirements with personas, features, and success metrics',
  },
  {
    type: 'tdd',
    icon: Code,
    description: 'Technical design with data mapping, error handling, and implementation',
  },
];

export function GenerationForm() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<ErrorDetails | null>(null);
  const [simpleError, setSimpleError] = useState<string | null>(null);
  const [promptConfigs, setPromptConfigs] = useState<PromptConfig[]>([]);
  const [formData, setFormData] = useState<FormData>({
    targetUrl: '',
    additionalUrls: '',
    keywords: '',
    documentTypes: ['system_analysis', 'prd', 'tdd'],
    anthropicKey: '',
    groqKey: '',
    platformName: '',
    additionalNotes: '',
    promptConfigId: '',
  });

  // Load API keys from sessionStorage and fetch prompt configs on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedAnthropic = sessionStorage.getItem('anthropic_key');
      const savedGroq = sessionStorage.getItem('groq_key');
      if (savedAnthropic || savedGroq) {
        setFormData(prev => ({
          ...prev,
          anthropicKey: savedAnthropic || '',
          groqKey: savedGroq || '',
        }));
      }
    }

    // Fetch prompt configs
    fetch('/api/prompt-configs?is_active=true')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setPromptConfigs(data);
        }
      })
      .catch(err => console.error('Failed to fetch prompt configs:', err));
  }, []);

  const toggleDocumentType = (type: AgentType) => {
    setFormData(prev => ({
      ...prev,
      documentTypes: prev.documentTypes.includes(type)
        ? prev.documentTypes.filter(t => t !== type)
        : [...prev.documentTypes, type],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSimpleError(null);

    if (!formData.targetUrl) {
      setSimpleError('Please enter a target URL');
      return;
    }

    // Basic URL validation
    try {
      new URL(formData.targetUrl);
    } catch {
      setSimpleError('Please enter a valid URL (e.g., https://docs.example.com/api)');
      return;
    }

    if (formData.documentTypes.length === 0) {
      setSimpleError('Please select at least one document type');
      return;
    }

    if (!formData.anthropicKey || !formData.groqKey) {
      setSimpleError('Both API keys are required');
      return;
    }

    // Validate API key formats
    if (!formData.anthropicKey.startsWith('sk-ant-')) {
      setSimpleError('Anthropic API key should start with "sk-ant-"');
      return;
    }

    if (!formData.groqKey.startsWith('gsk_')) {
      setSimpleError('Groq API key should start with "gsk_"');
      return;
    }

    setIsSubmitting(true);

    // Save API keys to sessionStorage
    sessionStorage.setItem('anthropic_key', formData.anthropicKey);
    sessionStorage.setItem('groq_key', formData.groqKey);

    try {
      const response = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUrl: formData.targetUrl,
          documentTypes: formData.documentTypes,
          apiKeys: {
            anthropic: formData.anthropicKey,
            groq: formData.groqKey,
          },
          options: {
            platformName: formData.platformName || undefined,
            additionalNotes: formData.additionalNotes || undefined,
            additionalUrls: formData.additionalUrls ? formData.additionalUrls.split('\n').map(u => u.trim()).filter(Boolean) : undefined,
            keywords: formData.keywords ? formData.keywords.split(',').map(k => k.trim()).filter(Boolean) : undefined,
            promptConfigId: formData.promptConfigId || undefined,
          },
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        // Check if this is a structured error response
        if (data.error && data.code) {
          setError(data as ErrorDetails);
        } else {
          setSimpleError(data.message || 'Failed to create job');
        }
        setIsSubmitting(false);
        return;
      }

      router.push(`/jobs/${data.jobId}`);
    } catch (err) {
      setSimpleError(err instanceof Error ? err.message : 'An error occurred');
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* URL Input */}
      <div>
        <label htmlFor="url" className="block text-sm font-medium text-slate-700 mb-2">
          API Documentation URL <span className="text-red-500">*</span>
        </label>
        <input
          id="url"
          type="url"
          value={formData.targetUrl}
          onChange={e => setFormData(prev => ({ ...prev, targetUrl: e.target.value }))}
          placeholder="https://docs.example.com/api"
          className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
          disabled={isSubmitting}
        />
      </div>

      {/* Additional URLs */}
      <div>
        <label htmlFor="additionalUrls" className="block text-sm font-medium text-slate-700 mb-2">
          Additional Documentation URLs <span className="text-slate-400">(optional)</span>
        </label>
        <textarea
          id="additionalUrls"
          value={formData.additionalUrls}
          onChange={e => setFormData(prev => ({ ...prev, additionalUrls: e.target.value }))}
          placeholder="Enter additional URLs (one per line):
https://docs.example.com/authentication
https://docs.example.com/api-reference"
          rows={3}
          className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-primary focus:border-primary transition-colors resize-none text-sm"
          disabled={isSubmitting}
        />
        <p className="text-xs text-slate-500 mt-1">Add related documentation pages to improve extraction accuracy</p>
      </div>

      {/* Keywords */}
      <div>
        <label htmlFor="keywords" className="block text-sm font-medium text-slate-700 mb-2">
          Focus Keywords <span className="text-slate-400">(optional)</span>
        </label>
        <input
          id="keywords"
          type="text"
          value={formData.keywords}
          onChange={e => setFormData(prev => ({ ...prev, keywords: e.target.value }))}
          placeholder="e.g., JDBC driver, OAuth, REST API, pagination"
          className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
          disabled={isSubmitting}
        />
        <p className="text-xs text-slate-500 mt-1">Comma-separated keywords to guide content extraction</p>
      </div>

      {/* Document Types */}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-3">
          Document Types
        </label>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {DOCUMENT_OPTIONS.map(({ type, icon: Icon, description }) => (
            <button
              key={type}
              type="button"
              onClick={() => toggleDocumentType(type)}
              disabled={isSubmitting}
              className={cn(
                'p-4 rounded-lg border-2 text-left transition-all',
                formData.documentTypes.includes(type)
                  ? 'border-primary bg-primary/5'
                  : 'border-slate-200 hover:border-slate-300'
              )}
            >
              <div className="flex items-center gap-2 mb-2">
                <Icon className={cn(
                  'w-5 h-5',
                  formData.documentTypes.includes(type) ? 'text-primary' : 'text-slate-400'
                )} />
                <span className="font-medium">{AGENT_LABELS[type]}</span>
              </div>
              <p className="text-xs text-slate-500">{description}</p>
            </button>
          ))}
        </div>
      </div>

      {/* API Keys */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="anthropic" className="block text-sm font-medium text-slate-700 mb-2">
            Anthropic API Key
          </label>
          <input
            id="anthropic"
            type="password"
            value={formData.anthropicKey}
            onChange={e => setFormData(prev => ({ ...prev, anthropicKey: e.target.value }))}
            placeholder="sk-ant-..."
            className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
            disabled={isSubmitting}
          />
        </div>
        <div>
          <label htmlFor="groq" className="block text-sm font-medium text-slate-700 mb-2">
            Groq API Key
          </label>
          <input
            id="groq"
            type="password"
            value={formData.groqKey}
            onChange={e => setFormData(prev => ({ ...prev, groqKey: e.target.value }))}
            placeholder="gsk_..."
            className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
            disabled={isSubmitting}
          />
        </div>
      </div>

      {/* Prompt Configuration */}
      {promptConfigs.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="promptConfig" className="block text-sm font-medium text-slate-700">
              Prompt Configuration <span className="text-slate-400">(optional)</span>
            </label>
            <Link
              href="/prompts"
              className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700"
            >
              <Settings2 className="w-3 h-3" />
              Manage Prompts
            </Link>
          </div>
          <select
            id="promptConfig"
            value={formData.promptConfigId}
            onChange={e => setFormData(prev => ({ ...prev, promptConfigId: e.target.value }))}
            className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
            disabled={isSubmitting}
          >
            <option value="">Use default prompts</option>
            {promptConfigs.map(config => (
              <option key={config.id} value={config.id}>
                {config.name} ({AGENT_LABELS[config.agent_type as AgentType] || config.agent_type})
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-500 mt-1">
            Select a custom prompt configuration to modify generation behavior
          </p>
        </div>
      )}

      {/* Link to prompts page when no configs exist */}
      {promptConfigs.length === 0 && (
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-600">Want to customize generation prompts?</span>
            <Link
              href="/prompts"
              className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium"
            >
              <Settings2 className="w-4 h-4" />
              Configure Prompts
            </Link>
          </div>
        </div>
      )}

      {/* Optional Fields */}
      <div className="space-y-4">
        <div>
          <label htmlFor="platform" className="block text-sm font-medium text-slate-700 mb-2">
            Platform Name <span className="text-slate-400">(optional)</span>
          </label>
          <input
            id="platform"
            type="text"
            value={formData.platformName}
            onChange={e => setFormData(prev => ({ ...prev, platformName: e.target.value }))}
            placeholder="e.g., Salesforce, Shopify, HubSpot"
            className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
            disabled={isSubmitting}
          />
        </div>
        <div>
          <label htmlFor="notes" className="block text-sm font-medium text-slate-700 mb-2">
            Additional Notes <span className="text-slate-400">(optional)</span>
          </label>
          <textarea
            id="notes"
            value={formData.additionalNotes}
            onChange={e => setFormData(prev => ({ ...prev, additionalNotes: e.target.value }))}
            placeholder="Any specific requirements or context..."
            rows={3}
            className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-primary focus:border-primary transition-colors resize-none"
            disabled={isSubmitting}
          />
        </div>
      </div>

      {/* URL Tip */}
      <div className="p-3 rounded-lg bg-blue-50 border border-blue-100">
        <div className="flex items-start gap-2 text-sm text-blue-700">
          <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Tip: Use API documentation URLs</p>
            <p className="text-xs mt-1 opacity-75">
              For best results, use URLs that point directly to API reference documentation
              (e.g., /api/docs, /developer/reference), not product or marketing pages.
            </p>
          </div>
        </div>
      </div>

      {/* Error Message */}
      {error && <ErrorFeedback error={error} />}

      {simpleError && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          {simpleError}
        </div>
      )}

      {/* Submit Button */}
      <button
        type="submit"
        disabled={isSubmitting}
        className={cn(
          'w-full py-4 rounded-lg font-medium text-white transition-all',
          isSubmitting
            ? 'bg-slate-400 cursor-not-allowed'
            : 'bg-primary hover:bg-primary/90'
        )}
      >
        {isSubmitting ? (
          <span className="flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            Creating Job...
          </span>
        ) : (
          'Generate Documents'
        )}
      </button>
    </form>
  );
}
