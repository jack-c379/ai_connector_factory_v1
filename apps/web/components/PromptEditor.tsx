'use client';

import { useState, useEffect } from 'react';
import {
  X,
  Save,
  Loader2,
  AlertCircle,
  Info,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { AGENT_LABELS, AgentType } from '@/lib/types';

// Section definitions for each agent type - MUST match actual agent section IDs
const AGENT_SECTIONS: Record<string, { id: string; title: string }[]> = {
  system_analysis: [
    { id: 'overview', title: '1. Platform Overview & Executive Summary' },
    { id: 'authentication', title: '2. Authentication & Authorization' },
    { id: 'api_architecture', title: '3. API Architecture & Design' },
    { id: 'api_objects', title: '4. API Objects & Data Model' },
    { id: 'pagination', title: '5. Pagination & Rate Limiting' },
    { id: 'error_handling', title: '6. Error Handling & Recovery' },
    { id: 'data_types', title: '7. Data Types & Schema Mapping' },
    { id: 'sync_strategies', title: '8. Sync Strategies & Incremental Load' },
    { id: 'connector_design', title: '9. Connector Architecture Design' },
    { id: 'recommendations', title: '10. Implementation Recommendations & Next Steps' },
  ],
  prd: [
    { id: 'executive_summary', title: '1. Executive Summary' },
    { id: 'problem_statement', title: '2. Problem Statement & Opportunity' },
    { id: 'goals_objectives', title: '3. Goals & Objectives' },
    { id: 'competitive_landscape', title: '4. Competitive Landscape' },
    { id: 'user_stories', title: '5. User Stories & Requirements' },
    { id: 'functional_requirements', title: '6. Functional Requirements' },
    { id: 'technical_requirements', title: '7. Technical Requirements & Architecture' },
    { id: 'api_integration', title: '8. API Integration Specification' },
    { id: 'assumptions_dependencies', title: '9. Assumptions & Dependencies' },
    { id: 'success_metrics', title: '10. Success Metrics & KPIs' },
    { id: 'timeline', title: '11. Timeline & Milestones' },
    { id: 'risks', title: '12. Risks & Mitigations' },
  ],
  tdd: [
    { id: 'authentication', title: '1. Authentication Mechanisms' },
    { id: 'supported_objects', title: '2. Supported Objects & Entities' },
    { id: 'fetching_methods', title: '3. Data Fetching Methods' },
    { id: 'data_type_mapping', title: '4. Data Type Mappings' },
    { id: 'rate_limits', title: '5. API Rate Limits & Pagination' },
    { id: 'error_handling', title: '6. Error Handling & Resolution' },
    { id: 'batching_strategies', title: '7. Batching Strategies' },
    { id: 'implementation_approach', title: '8. Implementation Approach' },
    { id: 'partitioning_strategy', title: '9. Partitioning Strategy' },
    { id: 'open_questions', title: '10. Open Questions & Recommendations' },
    { id: 'architecture_overview', title: '11. Architecture Overview' },
    { id: 'tdd_assumptions_dependencies', title: '12. Technical Assumptions & Dependencies' },
    { id: 'ddl_handling', title: '13. DDL Handling (Schema Evolution)' },
  ],
  rud: [
    { id: 'authentication_guide', title: '1. Authentication Implementation Guide' },
    { id: 'object_discovery', title: '2. Object Discovery & Schema Fetching' },
    { id: 'pagination_implementation', title: '3. Pagination Implementation' },
    { id: 'rate_limit_handling', title: '4. Rate Limit Handling' },
    { id: 'incremental_sync', title: '5. Incremental Sync Implementation' },
    { id: 'error_retry_strategies', title: '6. Error Handling & Retry Strategies' },
    { id: 'data_type_handling', title: '7. Data Type Handling & Nested Structures' },
    { id: 'sandbox_production', title: '8. Sandbox vs Production Differences' },
    { id: 'complete_object_reference', title: '9. Complete Object & Field Reference' },
    { id: 'troubleshooting_guide', title: '10. Troubleshooting Guide' },
  ],
  verification: [
    { id: 'document_completeness', title: '1. Document Completeness Check' },
    { id: 'technical_accuracy', title: '2. Technical Accuracy Verification' },
    { id: 'consistency_check', title: '3. Cross-Document Consistency' },
    { id: 'code_validation', title: '4. Code Example Validation' },
    { id: 'source_verification', title: '5. Source Citation Verification' },
    { id: 'quality_summary', title: '6. Quality Summary & Recommendations' },
  ],
};

export interface PromptConfigData {
  id?: string;
  name: string;
  description: string;
  agent_type: AgentType | '';
  section_id: string;
  custom_prompt: string;
  prompt_additions: string;
  prompt_prefix: string;
  llm_parameters: {
    temperature?: number;
    max_tokens?: number;
    top_p?: number;
  };
  is_active: boolean;
  is_default: boolean;
  tags: string[];
}

interface PromptEditorProps {
  config?: PromptConfigData;
  onSave: (config: PromptConfigData) => Promise<void>;
  onClose: () => void;
  isOpen: boolean;
}

const DEFAULT_CONFIG: PromptConfigData = {
  name: '',
  description: '',
  agent_type: '',
  section_id: '',
  custom_prompt: '',
  prompt_additions: '',
  prompt_prefix: '',
  llm_parameters: {},
  is_active: true,
  is_default: false,
  tags: [],
};

export function PromptEditor({ config, onSave, onClose, isOpen }: PromptEditorProps) {
  const [formData, setFormData] = useState<PromptConfigData>(DEFAULT_CONFIG);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [tagInput, setTagInput] = useState('');

  useEffect(() => {
    if (config) {
      setFormData(config);
    } else {
      setFormData(DEFAULT_CONFIG);
    }
  }, [config, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation
    if (!formData.name.trim()) {
      setError('Name is required');
      return;
    }
    if (!formData.agent_type) {
      setError('Agent type is required');
      return;
    }
    if (!formData.custom_prompt && !formData.prompt_additions && !formData.prompt_prefix) {
      setError('At least one prompt customization is required');
      return;
    }

    setIsSaving(true);
    try {
      await onSave(formData);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setIsSaving(false);
    }
  };

  const addTag = () => {
    if (tagInput.trim() && !formData.tags.includes(tagInput.trim())) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, tagInput.trim()],
      }));
      setTagInput('');
    }
  };

  const removeTag = (tag: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter(t => t !== tag),
    }));
  };

  const sections = formData.agent_type ? AGENT_SECTIONS[formData.agent_type] || [] : [];

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <h2 className="text-lg font-semibold text-slate-900">
            {config?.id ? 'Edit Prompt Configuration' : 'New Prompt Configuration'}
          </h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., Database Connector Template"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Agent Type <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.agent_type}
                onChange={e => setFormData(prev => ({
                  ...prev,
                  agent_type: e.target.value as AgentType,
                  section_id: '', // Reset section when agent changes
                }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Select agent type...</option>
                {Object.entries(AGENT_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Description
            </label>
            <input
              type="text"
              value={formData.description}
              onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Brief description of what this config does"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Section Selector */}
          {formData.agent_type && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Target Section
                <span className="text-slate-400 text-xs ml-2">(optional - leave empty to apply to all sections)</span>
              </label>
              <select
                value={formData.section_id}
                onChange={e => setFormData(prev => ({ ...prev, section_id: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">All sections</option>
                {sections.map(section => (
                  <option key={section.id} value={section.id}>{section.title}</option>
                ))}
              </select>
            </div>
          )}

          {/* Prompt Customizations */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <Info className="w-4 h-4 text-blue-500" />
              <span>Prompt Customizations (at least one required)</span>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Prompt Prefix
                <span className="text-slate-400 text-xs ml-2">(prepended to default prompt)</span>
              </label>
              <textarea
                value={formData.prompt_prefix}
                onChange={e => setFormData(prev => ({ ...prev, prompt_prefix: e.target.value }))}
                placeholder="Text added before the default prompt..."
                rows={3}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Prompt Additions
                <span className="text-slate-400 text-xs ml-2">(appended to default prompt)</span>
              </label>
              <textarea
                value={formData.prompt_additions}
                onChange={e => setFormData(prev => ({ ...prev, prompt_additions: e.target.value }))}
                placeholder="Additional instructions appended to the default prompt..."
                rows={4}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Custom Prompt Override
                <span className="text-slate-400 text-xs ml-2">(replaces default prompt entirely)</span>
              </label>
              <textarea
                value={formData.custom_prompt}
                onChange={e => setFormData(prev => ({ ...prev, custom_prompt: e.target.value }))}
                placeholder="Complete replacement for the default prompt (use with caution)..."
                rows={6}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
              />
            </div>
          </div>

          {/* Advanced Settings */}
          <div className="border border-slate-200 rounded-lg">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="w-full px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition-colors"
            >
              <span className="font-medium text-slate-700">Advanced Settings</span>
              {showAdvanced ? (
                <ChevronDown className="w-5 h-5 text-slate-400" />
              ) : (
                <ChevronRight className="w-5 h-5 text-slate-400" />
              )}
            </button>

            {showAdvanced && (
              <div className="px-4 pb-4 space-y-4 border-t border-slate-200">
                {/* LLM Parameters */}
                <div className="grid grid-cols-3 gap-4 pt-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Temperature
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="2"
                      value={formData.llm_parameters.temperature ?? ''}
                      onChange={e => setFormData(prev => ({
                        ...prev,
                        llm_parameters: {
                          ...prev.llm_parameters,
                          temperature: e.target.value ? parseFloat(e.target.value) : undefined,
                        },
                      }))}
                      placeholder="0.7"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Max Tokens
                    </label>
                    <input
                      type="number"
                      min="100"
                      max="8192"
                      value={formData.llm_parameters.max_tokens ?? ''}
                      onChange={e => setFormData(prev => ({
                        ...prev,
                        llm_parameters: {
                          ...prev.llm_parameters,
                          max_tokens: e.target.value ? parseInt(e.target.value) : undefined,
                        },
                      }))}
                      placeholder="4096"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Top P
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="1"
                      value={formData.llm_parameters.top_p ?? ''}
                      onChange={e => setFormData(prev => ({
                        ...prev,
                        llm_parameters: {
                          ...prev.llm_parameters,
                          top_p: e.target.value ? parseFloat(e.target.value) : undefined,
                        },
                      }))}
                      placeholder="1.0"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {/* Tags */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Tags
                  </label>
                  <div className="flex gap-2 mb-2 flex-wrap">
                    {formData.tags.map(tag => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-700 rounded text-sm"
                      >
                        {tag}
                        <button
                          type="button"
                          onClick={() => removeTag(tag)}
                          className="hover:text-blue-900"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={e => setTagInput(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag())}
                      placeholder="Add tag..."
                      className="flex-1 px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={addTag}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm"
                    >
                      Add
                    </button>
                  </div>
                </div>

                {/* Flags */}
                <div className="flex gap-6">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={e => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                      className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-slate-700">Active</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.is_default}
                      onChange={e => setFormData(prev => ({ ...prev, is_default: e.target.checked }))}
                      className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-slate-700">Set as default for this agent/section</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Error */}
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSaving}
            className={cn(
              'flex items-center gap-2 px-5 py-2 rounded-lg font-medium text-white transition-colors',
              isSaving ? 'bg-blue-400' : 'bg-blue-600 hover:bg-blue-700'
            )}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Save Configuration
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
