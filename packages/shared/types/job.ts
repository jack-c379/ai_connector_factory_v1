// Job-related types
// Enhanced with verification and quality tracking

export type JobStatus = 'pending' | 'processing' | 'completed' | 'completed_with_warnings' | 'failed' | 'cancelled';
export type AgentType = 'system_analysis' | 'prd' | 'tdd' | 'verification';
export type ProgressStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'skipped';
export type VerificationStatus = 'pending' | 'passed' | 'failed' | 'warnings' | 'skipped';

export interface Job {
  id: string;
  status: JobStatus;
  target_url: string;
  platform_name?: string;
  selected_version?: string;
  document_types: AgentType[];
  additional_notes?: string;
  extracted_data?: ExtractedData;
  system_analysis_result?: DocumentResult;
  prd_result?: DocumentResult;
  tdd_result?: DocumentResult;
  verification_result?: VerificationResult;
  quality_score?: number;
  verification_status?: VerificationStatus;
  regeneration_count?: number;
  error_message?: string;
  error_details?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  started_at?: string;
  completed_at?: string;
  total_tokens_used?: number;
  total_duration_ms?: number;
}

export interface JobProgress {
  id: string;
  job_id: string;
  agent_type: AgentType;
  section_id: string;
  section_title: string;
  section_order: number;
  status: ProgressStatus;
  content?: string;
  error_message?: string;
  quality_score?: number;
  verification_issues?: VerificationIssue[];
  regeneration_count?: number;
  started_at?: string;
  completed_at?: string;
  tokens_used?: number;
  created_at: string;
  updated_at: string;
}

export interface CreateJobRequest {
  target_url: string;
  document_types: AgentType[];
  platform_name?: string;
  selected_version?: string;
  additional_notes?: string;
  api_keys: {
    anthropic: string;
    groq: string;
  };
}

export interface CreateJobResponse {
  success: boolean;
  job_id: string;
  message?: string;
}

export interface ExtractedData {
  platformName?: string;
  platformType?: string;
  company?: string;
  version?: string;
  description?: string;
  officialDocsUrl?: string;
  keyFeatures?: string[];
  technicalDetails?: TechnicalDetails;
  pricing?: PricingInfo;
  useCases?: string[];
  targetAudience?: string;
  detectedVersions?: string[];
  securityFeatures?: SecurityFeatures;
  apiObjects?: string[];
  endpoints?: string[];
  changeTracking?: ChangeTrackingInfo;
  rawContent?: RawContent;
  extractedAt?: string;
}

export interface TechnicalDetails {
  architecture?: string;
  apis?: {
    restApi?: string;
    bulkApi?: string;
    streamingApi?: string;
    graphqlApi?: string;
  };
  authentication?: {
    methods?: string[];
    oauthFlows?: string[];
    tokenEndpoint?: string;
    authEndpoint?: string;
  };
  dataFormats?: string;
  pagination?: {
    type?: string;
    defaultPageSize?: string;
    maxPageSize?: string;
  };
  rateLimits?: {
    requestsPerSecond?: string;
    requestsPerDay?: string;
    headers?: string[];
  };
  webhooks?: string;
  baseUrl?: string;
  sdks?: string[];
}

export interface PricingInfo {
  model?: string;
  tiers?: string[];
  apiLimits?: string;
}

export interface SecurityFeatures {
  encryption?: string;
  compliance?: string[];
  fieldLevelSecurity?: string;
}

export interface ChangeTrackingInfo {
  incrementalSupport?: boolean;
  watermarkField?: string;
  deleteDetection?: string;
}

export interface RawContent {
  url: string;
  title?: string;
  metaDescription?: string;
  h1?: string;
  sections?: Array<{
    level: string;
    heading: string;
    content: string;
  }>;
  mainContent?: string;
  links?: Array<{ text: string; href: string }>;
  tables?: string[][];
  codeBlocks?: string[];
  rawText?: string;
}

export interface DocumentResult {
  sections: GeneratedSection[];
  generatedAt: string;
  totalTokens?: number;
}

export interface GeneratedSection {
  id: string;
  title: string;
  content: string;
  order: number;
  qualityScore?: number;
  regenerationCount?: number;
}

// Verification-related types
export interface VerificationResult {
  sections: VerificationSection[];
  totalTokens: number;
  generatedAt: string;
  overallQualityScore: number;
  verificationStatus: VerificationStatus;
  issues: VerificationIssue[];
  regenerationRequests: RegenerationRequest[];
}

export interface VerificationSection {
  id: string;
  title: string;
  content: string;
  order: number;
}

export interface VerificationIssue {
  sectionId: string;
  agentType: AgentType;
  issueType: 'data_mismatch' | 'hallucination' | 'missing_table' | 'invalid_syntax' | 'cross_reference_error' | 'quality_below_threshold';
  severity: 'critical' | 'warning' | 'info';
  message: string;
  suggestedFix?: string;
  resolved?: boolean;
}

export interface RegenerationRequest {
  sectionId: string;
  agentType: AgentType;
  reason: string;
  currentScore: number;
  targetScore: number;
}
