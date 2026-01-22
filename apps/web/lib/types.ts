// Frontend types for URL Document Generator
// Enhanced with verification agent and quality tracking

export type AgentType = 'system_analysis' | 'prd' | 'tdd' | 'rud' | 'verification';
export type GenerationAgentType = 'system_analysis' | 'prd' | 'tdd' | 'rud';
export type JobStatus = 'pending' | 'processing' | 'completed' | 'completed_with_warnings' | 'failed' | 'pending_retry';
export type VerificationStatus = 'pending' | 'passed' | 'failed' | 'warnings' | 'skipped';

export interface Job {
  id: string;
  status: JobStatus;
  target_url: string;
  platform_name?: string;
  document_types: AgentType[];
  extracted_data?: Record<string, unknown>;
  system_analysis_result?: AgentResult;
  prd_result?: AgentResult;
  tdd_result?: AgentResult;
  rud_result?: AgentResult;
  verification_result?: VerificationResult;
  quality_score?: number;
  verification_status?: VerificationStatus;
  error_message?: string;
  error_details?: Record<string, unknown>;
  total_tokens?: number;
  duration_ms?: number;
  created_at: string;
  completed_at?: string;
}

export interface JobProgress {
  id: string;
  job_id: string;
  agent_type: AgentType;
  section_name: string;
  section_order: number;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  content?: string;
  error_message?: string;
  quality_score?: number;
  regeneration_count?: number;
  tokens_used?: number;
  started_at?: string;
  completed_at?: string;
}

export interface AgentResultSection {
  id: string;
  title: string;
  content: string;
  order: number;
}

export interface AgentResult {
  sections: AgentResultSection[] | Record<string, string>;
  totalTokens: number;
  durationMs?: number;
  generatedAt?: string;
  completedSections?: number;
  totalSections?: number;
  isComplete?: boolean;
  overallQualityScore?: number;
}

export interface VerificationResult {
  sections: Record<string, string>;
  totalTokens: number;
  overallQualityScore: number;
  verificationStatus: VerificationStatus;
  issues: VerificationIssue[];
  regenerationRequests: RegenerationRequest[];
}

export interface VerificationIssue {
  sectionId: string;
  agentType: AgentType;
  issueType: string;
  severity: 'critical' | 'warning' | 'info';
  message: string;
  suggestedFix?: string;
}

export interface RegenerationRequest {
  sectionId: string;
  agentType: AgentType;
  reason: string;
  currentScore: number;
  targetScore: number;
}

export interface GenerationRequest {
  targetUrl: string;
  documentTypes: GenerationAgentType[];
  apiKeys: {
    anthropic: string;
    groq: string;
  };
  options?: {
    platformName?: string;
    selectedVersion?: string;
    additionalNotes?: string;
    additionalUrls?: string[];
    keywords?: string[];
    enableVerification?: boolean;
    enableQualityValidation?: boolean;
    promptConfigId?: string;  // Custom prompt configuration ID
  };
}

export const AGENT_LABELS: Record<AgentType, string> = {
  system_analysis: 'System Analysis',
  prd: 'Product Requirements',
  tdd: 'Technical Design',
  rud: 'Implementation Guide',
  verification: 'Quality Verification',
};

export const AGENT_SECTIONS: Record<AgentType, string[]> = {
  system_analysis: [
    'Platform Overview',
    'Authentication & Authorization',
    'API Architecture',
    'API Objects & Data Model',
    'Pagination & Rate Limiting',
    'Error Handling',
    'Data Types & Schema',
    'Sync Strategies',
    'Connector Design',
    'Implementation Recommendations',
  ],
  prd: [
    'Executive Summary',
    'Problem Statement',
    'Goals & Objectives',
    'User Stories',
    'Functional Requirements',
    'Technical Requirements',
    'API Integration',
    'Success Metrics',
    'Timeline & Milestones',
    'Risks & Mitigations',
  ],
  tdd: [
    'Authentication Mechanisms',
    'Supported Objects',
    'Data Fetching Methods',
    'Data Type Mapping',
    'Rate Limits & Pagination',
    'Error Handling',
    'Batching Strategies',
    'Implementation Approach',
    'Partitioning Strategy',
    'Open Questions & Recommendations',
  ],
  rud: [
    'Authentication Implementation Guide',
    'Object Discovery & Schema Fetching',
    'Pagination Implementation',
    'Rate Limit Handling',
    'Incremental Sync Implementation',
    'Error Handling & Retry Strategies',
    'Data Type Handling & Nested Structures',
    'Sandbox vs Production Differences',
    'Complete Object & Field Reference',
    'Troubleshooting Guide',
  ],
  verification: [
    'Data Consistency',
    'Hallucination Detection',
    'Table Validation',
    'Code Syntax Check',
    'Cross-Reference Check',
    'Quality Scoring',
  ],
};

// Quality thresholds
export const QUALITY_THRESHOLDS = {
  PASS_THRESHOLD: 80,
  WARNING_THRESHOLD: 70,
  MAX_REGENERATION_ATTEMPTS: 2,
} as const;

// Status badge colors
export const STATUS_COLORS: Record<JobStatus | VerificationStatus, string> = {
  pending: 'bg-gray-100 text-gray-800',
  processing: 'bg-blue-100 text-blue-800',
  completed: 'bg-green-100 text-green-800',
  completed_with_warnings: 'bg-yellow-100 text-yellow-800',
  failed: 'bg-red-100 text-red-800',
  pending_retry: 'bg-amber-100 text-amber-800',
  passed: 'bg-green-100 text-green-800',
  warnings: 'bg-yellow-100 text-yellow-800',
  skipped: 'bg-gray-100 text-gray-800',
};

// Quality score colors
export function getQualityScoreColor(score: number): string {
  if (score >= QUALITY_THRESHOLDS.PASS_THRESHOLD) {
    return 'text-green-600';
  } else if (score >= QUALITY_THRESHOLDS.WARNING_THRESHOLD) {
    return 'text-yellow-600';
  }
  return 'text-red-600';
}
