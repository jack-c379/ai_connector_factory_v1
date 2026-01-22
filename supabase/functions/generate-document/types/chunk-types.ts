// Type definitions for chunked document generation
// Supports rolling context, checkpoints, and incremental saves

export type AgentType = 'system_analysis' | 'prd' | 'tdd' | 'rud' | 'verification';
export type GenerationAgentType = 'system_analysis' | 'prd' | 'tdd' | 'rud';
export type ChunkStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'retrying';

// Quality thresholds
export const QUALITY_THRESHOLDS = {
  PASS_THRESHOLD: 80,
  WARNING_THRESHOLD: 70,
  MAX_REGENERATION_ATTEMPTS: 2,
  MAX_CHUNK_ATTEMPTS: 3,
} as const;

// Chunk definitions per agent type
export const CHUNK_DEFINITIONS: Record<GenerationAgentType, ChunkDefinition[]> = {
  system_analysis: [
    { index: 0, sectionIds: ['overview', 'authentication', 'api_architecture'], purpose: 'Foundation' },
    { index: 1, sectionIds: ['api_objects', 'pagination', 'error_handling'], purpose: 'Core mechanics' },
    { index: 2, sectionIds: ['data_types', 'sync_strategies'], purpose: 'Data patterns' },
    { index: 3, sectionIds: ['connector_design', 'recommendations'], purpose: 'Synthesis' },
  ],
  prd: [
    { index: 0, sectionIds: ['executive_summary', 'problem_statement', 'goals_objectives'], purpose: 'Context' },
    { index: 1, sectionIds: ['competitive_landscape', 'user_stories', 'functional_requirements'], purpose: 'Requirements' },
    { index: 2, sectionIds: ['technical_requirements', 'api_integration', 'assumptions_dependencies'], purpose: 'Technical' },
    { index: 3, sectionIds: ['success_metrics', 'timeline', 'risks'], purpose: 'Planning' },
  ],
  tdd: [
    { index: 0, sectionIds: ['authentication', 'supported_objects'], purpose: 'Foundation' },
    { index: 1, sectionIds: ['fetching_methods', 'data_type_mapping'], purpose: 'Data handling' },
    { index: 2, sectionIds: ['rate_limits', 'error_handling'], purpose: 'Reliability' },
    { index: 3, sectionIds: ['batching_strategies', 'implementation_approach'], purpose: 'Implementation' },
    { index: 4, sectionIds: ['partitioning_strategy', 'open_questions'], purpose: 'Planning & Decisions' },
    // NEW: Architecture and DDL sections (Google DTS standard)
    { index: 5, sectionIds: ['architecture_overview', 'tdd_assumptions_dependencies', 'ddl_handling'], purpose: 'Architecture & Schema' },
  ],
  // NEW: RUD (Implementation Guide) - Based on Stripe RUD reference
  rud: [
    { index: 0, sectionIds: ['authentication_guide', 'object_discovery'], purpose: 'Setup & Discovery' },
    { index: 1, sectionIds: ['pagination_implementation', 'rate_limit_handling'], purpose: 'API Mechanics' },
    { index: 2, sectionIds: ['incremental_sync', 'error_retry_strategies'], purpose: 'Sync & Errors' },
    { index: 3, sectionIds: ['data_type_handling', 'sandbox_production'], purpose: 'Data & Environments' },
    { index: 4, sectionIds: ['complete_object_reference', 'troubleshooting_guide'], purpose: 'Reference & Support' },
  ],
};

export interface ChunkDefinition {
  index: number;
  sectionIds: string[];
  purpose: string;
}

export interface GenerationChunk {
  id: string;
  jobId: string;
  agentType: GenerationAgentType;
  chunkIndex: number;
  sectionIds: string[];
  status: ChunkStatus;
  sectionsContent: Record<string, string> | null;
  validationPassed: boolean | null;
  validationScore: number | null;
  validationIssues: ValidationIssue[] | null;
  attemptCount: number;
  maxAttempts: number;
  lastError: string | null;
  tokensUsed: number;
  durationMs: number;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface ValidationIssue {
  sectionId: string;
  type: 'error' | 'warning' | 'info';
  message: string;
  suggestedFix?: string;
}

// Rolling context for memory-efficient generation
export interface RollingContext {
  // Fixed context (always included) - ~4000 tokens
  extractedData: Record<string, unknown>;
  platformName: string;
  selectedVersion: string;
  additionalNotes?: string;

  // Rolling window (last 2 chunks) - ~4000 tokens
  recentChunks: ChunkSummary[];

  // Condensed history - ~1000 tokens
  documentSummary: string;

  // Current chunk sections - grows during chunk generation
  currentChunkSections: Record<string, string>;

  // Cross-agent dependencies - ~1500 tokens
  dependencies?: {
    systemAnalysis?: DocumentSummary;
    prd?: DocumentSummary;
  };
}

export interface ChunkSummary {
  agentType: GenerationAgentType;
  chunkIndex: number;
  sectionIds: string[];
  keyPoints: string[];
  tokensUsed: number;
}

export interface DocumentSummary {
  agentType: GenerationAgentType;
  keyPoints: string[];
  importantValues: Record<string, string>;
  sectionsCompleted: string[];
}

// Job checkpoint for resume capability
export interface JobCheckpoint {
  id: string;
  jobId: string;
  currentAgent: AgentType;
  currentChunkIndex: number;
  rollingContext: RollingContext;
  documentSummary: string | null;
  completedAgents: GenerationAgentType[];
  agentSummaries: Record<GenerationAgentType, DocumentSummary>;
  lastSuccessfulChunkId: string | null;
  failureReason: string | null;
  failureCount: number;
  canResume: boolean;
  lastResumedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// Chunk generation result
export interface ChunkGenerationResult {
  chunkId: string;
  sections: GeneratedSection[];
  totalTokens: number;
  durationMs: number;
  validationPassed: boolean;
  validationScore: number;
  validationIssues: ValidationIssue[];
}

export interface GeneratedSection {
  id: string;
  title: string;
  content: string;
  order: number;
  qualityScore?: number;
  regenerationCount?: number;
}

// Agent result (compatible with existing code)
export interface AgentResult {
  sections: GeneratedSection[];
  totalTokens: number;
  generatedAt: string;
  overallQualityScore?: number;
}

// Section definition
export interface AgentSection {
  id: string;
  title: string;
  order: number;
  required: boolean;
}

// Generation context for prompts
export interface GenerationContext {
  extractedData: Record<string, unknown>;
  platformName: string;
  selectedVersion: string;
  additionalNotes?: string;
  previousSections: Record<string, string>;
  dependencies?: {
    systemAnalysis?: Record<string, unknown>;
    prd?: Record<string, unknown>;
  };
}

// Database row types (for Supabase queries)
export interface GenerationChunkRow {
  id: string;
  job_id: string;
  agent_type: string;
  chunk_index: number;
  section_ids: string[];
  status: string;
  sections_content: Record<string, string> | null;
  validation_passed: boolean | null;
  validation_score: number | null;
  validation_issues: ValidationIssue[] | null;
  attempt_count: number;
  max_attempts: number;
  last_error: string | null;
  tokens_used: number;
  duration_ms: number;
  created_at: string;
  updated_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export interface JobCheckpointRow {
  id: string;
  job_id: string;
  current_agent: string;
  current_chunk_index: number;
  rolling_context: RollingContext;
  document_summary: string | null;
  completed_agents: string[];
  agent_summaries: Record<string, DocumentSummary>;
  last_successful_chunk_id: string | null;
  failure_reason: string | null;
  failure_count: number;
  can_resume: boolean;
  last_resumed_at: string | null;
  created_at: string;
  updated_at: string;
}

// Convert database row to domain object
export function toGenerationChunk(row: GenerationChunkRow): GenerationChunk {
  return {
    id: row.id,
    jobId: row.job_id,
    agentType: row.agent_type as GenerationAgentType,
    chunkIndex: row.chunk_index,
    sectionIds: row.section_ids,
    status: row.status as ChunkStatus,
    sectionsContent: row.sections_content,
    validationPassed: row.validation_passed,
    validationScore: row.validation_score,
    validationIssues: row.validation_issues,
    attemptCount: row.attempt_count,
    maxAttempts: row.max_attempts,
    lastError: row.last_error,
    tokensUsed: row.tokens_used,
    durationMs: row.duration_ms,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    startedAt: row.started_at,
    completedAt: row.completed_at,
  };
}

export function toJobCheckpoint(row: JobCheckpointRow): JobCheckpoint {
  return {
    id: row.id,
    jobId: row.job_id,
    currentAgent: row.current_agent as AgentType,
    currentChunkIndex: row.current_chunk_index,
    rollingContext: row.rolling_context,
    documentSummary: row.document_summary,
    completedAgents: row.completed_agents as GenerationAgentType[],
    agentSummaries: row.agent_summaries as Record<GenerationAgentType, DocumentSummary>,
    lastSuccessfulChunkId: row.last_successful_chunk_id,
    failureReason: row.failure_reason,
    failureCount: row.failure_count,
    canResume: row.can_resume,
    lastResumedAt: row.last_resumed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Helper to count total chunks for a job
export function getTotalChunks(documentTypes: GenerationAgentType[]): number {
  return documentTypes.reduce((sum, agentType) => {
    return sum + CHUNK_DEFINITIONS[agentType].length;
  }, 0);
}
