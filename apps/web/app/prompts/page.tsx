'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Filter,
  ChevronLeft,
  Loader2,
  AlertCircle,
  XCircle,
  Download,
  Upload,
  Copy,
  ChevronDown,
  ChevronRight,
  FileText,
  Check,
  Eye,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { AGENT_LABELS, AgentType } from '@/lib/types';
import { PromptEditor, PromptConfigData } from '@/components/PromptEditor';
import { PromptViewer } from '@/components/PromptViewer';
import { getPromptContent } from '@/lib/default-prompts-content';

// All default prompts for each agent - mirrors the actual agent sections (v2)
const DEFAULT_PROMPTS: Record<string, { id: string; title: string; description: string }[]> = {
  system_analysis: [
    { id: 'overview', title: '1. Platform Overview & Executive Summary', description: 'High-level platform analysis and key findings' },
    { id: 'authentication', title: '2. Authentication & Authorization', description: 'Auth methods, OAuth flows, API keys, tokens' },
    { id: 'api_architecture', title: '3. API Architecture & Design', description: 'REST/GraphQL patterns, versioning, endpoints' },
    { id: 'api_objects', title: '4. API Objects & Data Model', description: 'Entities, relationships, schema structure' },
    { id: 'pagination', title: '5. Pagination & Rate Limiting', description: 'Cursor/offset pagination, rate limit handling' },
    { id: 'error_handling', title: '6. Error Handling & Recovery', description: 'Error codes, retry strategies, fallbacks' },
    { id: 'data_types', title: '7. Data Types & Schema Mapping', description: 'Type conversions, BigQuery/Snowflake mappings' },
    { id: 'sync_strategies', title: '8. Sync Strategies & Incremental Load', description: 'Full vs incremental sync, change detection' },
    { id: 'connector_design', title: '9. Connector Architecture Design', description: 'Component design, data flow patterns' },
    { id: 'recommendations', title: '10. Implementation Recommendations', description: 'Best practices and next steps' },
  ],
  prd: [
    { id: 'executive_summary', title: '1. Executive Summary', description: 'Project overview and key objectives' },
    { id: 'problem_statement', title: '2. Problem Statement & Opportunity', description: 'Business problem and market opportunity' },
    { id: 'goals_objectives', title: '3. Goals & Objectives', description: 'Measurable goals and success criteria' },
    { id: 'competitive_landscape', title: '4. Competitive Landscape', description: 'Competitor analysis including Fivetran, Airbyte, Weld' },
    { id: 'user_stories', title: '5. User Stories & Requirements', description: 'User personas and use cases' },
    { id: 'functional_requirements', title: '6. Functional Requirements', description: 'Feature specifications and capabilities' },
    { id: 'technical_requirements', title: '7. Technical Requirements', description: 'Architecture and technical constraints' },
    { id: 'api_integration', title: '8. API Integration Specification', description: 'Integration details and data flows' },
    { id: 'assumptions_dependencies', title: '9. Assumptions & Dependencies', description: 'Project assumptions and external dependencies' },
    { id: 'success_metrics', title: '10. Success Metrics & KPIs', description: 'Performance indicators and targets' },
    { id: 'timeline', title: '11. Timeline & Milestones', description: 'Project phases and deliverables' },
    { id: 'risks', title: '12. Risks & Mitigations', description: 'Risk assessment and mitigation strategies' },
  ],
  tdd: [
    { id: 'authentication', title: '1. Authentication Mechanisms', description: 'Detailed auth implementation with code examples' },
    { id: 'supported_objects', title: '2. Supported Objects & Entities', description: 'Complete object catalog and schemas' },
    { id: 'fetching_methods', title: '3. Data Fetching Methods', description: 'API call patterns and data retrieval' },
    { id: 'data_type_mapping', title: '4. Data Type Mappings', description: 'Type conversion tables and examples' },
    { id: 'rate_limits', title: '5. API Rate Limits & Pagination', description: 'Rate limit handling with code' },
    { id: 'error_handling', title: '6. Error Handling & Resolution', description: 'Error codes and handling strategies' },
    { id: 'batching_strategies', title: '7. Batching Strategies', description: 'Batch processing optimization' },
    { id: 'implementation_approach', title: '8. Implementation Approach', description: 'Step-by-step implementation guide' },
    { id: 'partitioning_strategy', title: '9. Partitioning Strategy', description: 'Data partitioning for scale' },
    { id: 'open_questions', title: '10. Open Questions & Recommendations', description: 'Unresolved issues and suggestions' },
    { id: 'architecture_overview', title: '11. Architecture Overview', description: 'System architecture diagrams' },
    { id: 'tdd_assumptions_dependencies', title: '12. Technical Assumptions', description: 'Technical constraints and dependencies' },
    { id: 'ddl_handling', title: '13. DDL Handling (Schema Evolution)', description: 'Schema change management' },
  ],
  rud: [
    { id: 'authentication_guide', title: '1. Authentication Implementation Guide', description: 'Step-by-step auth setup' },
    { id: 'object_discovery', title: '2. Object Discovery & Schema Fetching', description: 'Dynamic schema discovery' },
    { id: 'pagination_implementation', title: '3. Pagination Implementation', description: 'Pagination code examples' },
    { id: 'rate_limit_handling', title: '4. Rate Limit Handling', description: 'Rate limit implementation' },
    { id: 'incremental_sync', title: '5. Incremental Sync Implementation', description: 'Change tracking implementation' },
    { id: 'error_retry_strategies', title: '6. Error Handling & Retry', description: 'Retry logic and error handling' },
    { id: 'data_type_handling', title: '7. Data Type Handling', description: 'Type conversion implementation' },
    { id: 'sandbox_production', title: '8. Sandbox vs Production', description: 'Environment differences' },
    { id: 'complete_object_reference', title: '9. Complete Object Reference', description: 'Full field reference guide' },
    { id: 'troubleshooting_guide', title: '10. Troubleshooting Guide', description: 'Common issues and solutions' },
  ],
};

const AGENT_ORDER: AgentType[] = ['system_analysis', 'prd', 'tdd', 'rud'];

interface PromptConfig {
  id: string;
  name: string;
  description?: string;
  agent_type: AgentType;
  section_id?: string;
  custom_prompt?: string;
  prompt_additions?: string;
  prompt_prefix?: string;
  llm_parameters: Record<string, unknown>;
  is_active: boolean;
  is_default: boolean;
  created_by?: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export default function PromptsPage() {
  const [configs, setConfigs] = useState<PromptConfig[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAgent, setFilterAgent] = useState<string>('');
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<PromptConfigData | undefined>(undefined);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [expandedAgents, setExpandedAgents] = useState<Record<string, boolean>>({
    system_analysis: true,
    prd: true,
    tdd: true,
    rud: true,
  });
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerData, setViewerData] = useState<{
    title: string;
    content: string;
    agentType: string;
    sectionId: string;
  } | null>(null);

  const fetchConfigs = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/prompt-configs');
      if (!response.ok) throw new Error('Failed to fetch');
      const data = await response.json();
      setConfigs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load configurations');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfigs();
  }, [fetchConfigs]);

  const handleSave = async (config: PromptConfigData) => {
    const method = config.id ? 'PUT' : 'POST';
    const url = config.id ? `/api/prompt-configs/${config.id}` : '/api/prompt-configs';

    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.message || 'Failed to save');
    }

    fetchConfigs();
  };

  const handleDelete = async (id: string) => {
    try {
      const response = await fetch(`/api/prompt-configs/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete');
      setDeleteConfirm(null);
      fetchConfigs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete');
    }
  };

  const handleExport = () => {
    const dataStr = JSON.stringify(configs, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prompt-configs-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const importedConfigs = JSON.parse(text);

      if (!Array.isArray(importedConfigs)) {
        throw new Error('Invalid format: expected array');
      }

      for (const config of importedConfigs) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { id, created_at, updated_at, ...configData } = config;
        await fetch('/api/prompt-configs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(configData),
        });
      }

      fetchConfigs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import');
    }
  };

  // Get custom config for a specific agent/section
  const getCustomConfig = (agentType: string, sectionId: string) => {
    return configs.find(c => c.agent_type === agentType && c.section_id === sectionId);
  };

  // Get agent-wide config (no section_id)
  const getAgentWideConfig = (agentType: string) => {
    return configs.find(c => c.agent_type === agentType && !c.section_id);
  };

  const openEditorForSection = (agentType: AgentType, sectionId: string, sectionTitle: string) => {
    const existingConfig = getCustomConfig(agentType, sectionId);

    if (existingConfig) {
      setEditingConfig({
        id: existingConfig.id,
        name: existingConfig.name,
        description: existingConfig.description || '',
        agent_type: existingConfig.agent_type,
        section_id: existingConfig.section_id || '',
        custom_prompt: existingConfig.custom_prompt || '',
        prompt_additions: existingConfig.prompt_additions || '',
        prompt_prefix: existingConfig.prompt_prefix || '',
        llm_parameters: existingConfig.llm_parameters as PromptConfigData['llm_parameters'],
        is_active: existingConfig.is_active,
        is_default: existingConfig.is_default,
        tags: existingConfig.tags || [],
      });
    } else {
      setEditingConfig({
        name: `${AGENT_LABELS[agentType]} - ${sectionTitle}`,
        description: '',
        agent_type: agentType,
        section_id: sectionId,
        custom_prompt: '',
        prompt_additions: '',
        prompt_prefix: '',
        llm_parameters: {},
        is_active: true,
        is_default: false,
        tags: [],
      });
    }
    setIsEditorOpen(true);
  };

  const openEditorForAgent = (agentType: AgentType) => {
    const existingConfig = getAgentWideConfig(agentType);

    if (existingConfig) {
      setEditingConfig({
        id: existingConfig.id,
        name: existingConfig.name,
        description: existingConfig.description || '',
        agent_type: existingConfig.agent_type,
        section_id: '',
        custom_prompt: existingConfig.custom_prompt || '',
        prompt_additions: existingConfig.prompt_additions || '',
        prompt_prefix: existingConfig.prompt_prefix || '',
        llm_parameters: existingConfig.llm_parameters as PromptConfigData['llm_parameters'],
        is_active: existingConfig.is_active,
        is_default: existingConfig.is_default,
        tags: existingConfig.tags || [],
      });
    } else {
      setEditingConfig({
        name: `${AGENT_LABELS[agentType]} - All Sections`,
        description: 'Apply to all sections in this agent',
        agent_type: agentType,
        section_id: '',
        custom_prompt: '',
        prompt_additions: '',
        prompt_prefix: '',
        llm_parameters: {},
        is_active: true,
        is_default: false,
        tags: [],
      });
    }
    setIsEditorOpen(true);
  };

  const toggleAgent = (agentType: string) => {
    setExpandedAgents(prev => ({ ...prev, [agentType]: !prev[agentType] }));
  };

  const openViewer = (agentType: string, sectionId: string, sectionTitle: string) => {
    const promptContent = getPromptContent(agentType, sectionId);
    if (promptContent) {
      setViewerData({
        title: promptContent.title || sectionTitle,
        content: promptContent.content,
        agentType,
        sectionId,
      });
      setViewerOpen(true);
    }
  };

  // Filter prompts based on search
  const filteredAgents = AGENT_ORDER.filter(agent => {
    if (filterAgent && filterAgent !== agent) return false;
    if (!searchQuery) return true;

    const query = searchQuery.toLowerCase();
    const sections = DEFAULT_PROMPTS[agent] || [];
    return (
      AGENT_LABELS[agent].toLowerCase().includes(query) ||
      sections.some(s => s.title.toLowerCase().includes(query) || s.description.toLowerCase().includes(query))
    );
  });

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <ChevronLeft className="w-5 h-5 text-slate-600" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Prompt Configurations</h1>
            <p className="text-slate-600 text-sm">
              View and customize prompts for all document generation agents
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-3 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
          <label className="flex items-center gap-2 px-3 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer">
            <Upload className="w-4 h-4" />
            Import
            <input
              type="file"
              accept=".json"
              onChange={handleImport}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search prompts..."
            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={filterAgent}
            onChange={e => setFilterAgent(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Agents</option>
            {AGENT_ORDER.map(agent => (
              <option key={agent} value={agent}>{AGENT_LABELS[agent]}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">{error}</p>
          <button
            onClick={() => setError(null)}
            className="ml-auto text-red-500 hover:text-red-700"
          >
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
        </div>
      )}

      {/* Agent Prompts List */}
      {!isLoading && (
        <div className="space-y-6">
          {filteredAgents.map(agentType => {
            const sections = DEFAULT_PROMPTS[agentType] || [];
            const isExpanded = expandedAgents[agentType];
            const agentWideConfig = getAgentWideConfig(agentType);
            const customizedCount = configs.filter(c => c.agent_type === agentType).length;

            return (
              <div key={agentType} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {/* Agent Header */}
                <div
                  className="flex items-center justify-between p-4 bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors"
                  onClick={() => toggleAgent(agentType)}
                >
                  <div className="flex items-center gap-3">
                    {isExpanded ? (
                      <ChevronDown className="w-5 h-5 text-slate-500" />
                    ) : (
                      <ChevronRight className="w-5 h-5 text-slate-500" />
                    )}
                    <div>
                      <h2 className="font-semibold text-slate-900">{AGENT_LABELS[agentType]}</h2>
                      <p className="text-sm text-slate-500">
                        {sections.length} sections
                        {customizedCount > 0 && (
                          <span className="ml-2 text-blue-600">• {customizedCount} customized</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditorForAgent(agentType);
                    }}
                    className={cn(
                      "flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors",
                      agentWideConfig
                        ? "bg-blue-100 text-blue-700 hover:bg-blue-200"
                        : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                    )}
                  >
                    {agentWideConfig ? (
                      <>
                        <Pencil className="w-3 h-3" />
                        Edit Agent Config
                      </>
                    ) : (
                      <>
                        <Plus className="w-3 h-3" />
                        Add Agent Config
                      </>
                    )}
                  </button>
                </div>

                {/* Sections */}
                {isExpanded && (
                  <div className="divide-y divide-slate-100">
                    {sections.map(section => {
                      const customConfig = getCustomConfig(agentType, section.id);
                      const hasCustomization = !!customConfig;

                      return (
                        <div
                          key={section.id}
                          className={cn(
                            "flex items-center justify-between p-4 hover:bg-slate-50 transition-colors",
                            hasCustomization && "bg-blue-50/50"
                          )}
                        >
                          <div className="flex items-start gap-3">
                            <FileText className={cn(
                              "w-5 h-5 mt-0.5",
                              hasCustomization ? "text-blue-500" : "text-slate-400"
                            )} />
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="font-medium text-slate-800">{section.title}</h3>
                                {hasCustomization && (
                                  <span className="flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-700 rounded text-xs">
                                    <Check className="w-3 h-3" />
                                    Customized
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-slate-500">{section.description}</p>
                              {customConfig && (
                                <div className="flex items-center gap-2 mt-1">
                                  {customConfig.prompt_additions && (
                                    <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs">
                                      Additions
                                    </span>
                                  )}
                                  {customConfig.prompt_prefix && (
                                    <span className="px-2 py-0.5 bg-purple-100 text-purple-700 rounded text-xs">
                                      Prefix
                                    </span>
                                  )}
                                  {customConfig.custom_prompt && (
                                    <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded text-xs">
                                      Full Override
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => openViewer(agentType, section.id, section.title)}
                              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
                              title="View default prompt"
                            >
                              <Eye className="w-3 h-3" />
                              View
                            </button>
                            {hasCustomization && (
                              <button
                                onClick={() => setDeleteConfirm(customConfig.id)}
                                className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                                title="Remove customization"
                              >
                                <Trash2 className="w-4 h-4 text-red-500" />
                              </button>
                            )}
                            <button
                              onClick={() => openEditorForSection(agentType, section.id, section.title)}
                              className={cn(
                                "flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors",
                                hasCustomization
                                  ? "bg-blue-100 text-blue-700 hover:bg-blue-200"
                                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                              )}
                            >
                              {hasCustomization ? (
                                <>
                                  <Pencil className="w-3 h-3" />
                                  Edit
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3 h-3" />
                                  Customize
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-md w-full">
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Remove Customization?</h3>
            <p className="text-slate-600 mb-6">
              This will remove your custom prompt configuration. The default prompt will be used instead.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm)}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Editor Modal */}
      <PromptEditor
        isOpen={isEditorOpen}
        config={editingConfig}
        onSave={handleSave}
        onClose={() => {
          setIsEditorOpen(false);
          setEditingConfig(undefined);
        }}
      />

      {/* Prompt Viewer Modal */}
      {viewerData && (
        <PromptViewer
          isOpen={viewerOpen}
          onClose={() => {
            setViewerOpen(false);
            setViewerData(null);
          }}
          title={viewerData.title}
          content={viewerData.content}
          agentType={viewerData.agentType}
          sectionId={viewerData.sectionId}
        />
      )}
    </div>
  );
}
