// Verification types for document quality validation

export type VerificationStatus = 'pending' | 'passed' | 'failed' | 'warnings';

export type IssueType =
  | 'hallucination'
  | 'inconsistency'
  | 'missing_data'
  | 'invalid_table'
  | 'syntax_error'
  | 'missing_section'
  | 'placeholder_value';

export type IssueSeverity = 'critical' | 'warning' | 'info';

export interface VerificationIssue {
  id: string;
  type: IssueType;
  severity: IssueSeverity;
  location: string;
  sectionId: string;
  agentType: string;
  message: string;
  expected?: string;
  found?: string;
  suggestedFix?: string;
}

export interface SectionVerification {
  sectionId: string;
  agentType: string;
  score: number;
  passed: boolean;
  issues: VerificationIssue[];
  metrics: {
    dataAccuracy: number;
    tableQuality: number;
    codeQuality: number;
    completeness: number;
  };
}

export interface QualityScore {
  overall: number;
  status: VerificationStatus;
  breakdown: {
    dataAccuracy: { score: number; weight: number };
    tableQuality: { score: number; weight: number };
    codeQuality: { score: number; weight: number };
    consistency: { score: number; weight: number };
    completeness: { score: number; weight: number };
  };
}

export interface VerificationResult {
  jobId: string;
  overallScore: number;
  status: VerificationStatus;
  passed: boolean;
  qualityScore: QualityScore;
  sections: SectionVerification[];
  issues: VerificationIssue[];
  criticalIssues: VerificationIssue[];
  warnings: VerificationIssue[];
  sectionsToRegenerate: RegenerationRequest[];
  recommendations: string[];
  summary: string;
  verifiedAt: string;
}

export interface RegenerationRequest {
  agentType: string;
  sectionId: string;
  reason: string;
  priority: 'high' | 'medium' | 'low';
  previousScore: number;
  issues: VerificationIssue[];
  feedbackForRegeneration: string;
}

export interface VerificationContext {
  jobId: string;
  extractedData: Record<string, unknown>;
  generatedSections: GeneratedSection[];
  systemAnalysis?: AgentGenerationResult;
  prd?: AgentGenerationResult;
  tdd?: AgentGenerationResult;
  verificationResults?: {
    dataConsistency?: string;
    hallucinationCheck?: string;
    tableValidation?: string;
    codeSyntax?: string;
    crossReferences?: string;
  };
}

export interface GeneratedSection {
  id: string;
  agentType: string;
  title: string;
  content: string;
  order: number;
}

export interface AgentGenerationResult {
  sections: Record<string, string>;
  totalTokens: number;
  durationMs: number;
}

// Quality thresholds configuration
export const QUALITY_THRESHOLDS = {
  // Minimum score to pass (strict: 80+)
  PASS_THRESHOLD: 80,
  // Score that triggers warnings
  WARNING_THRESHOLD: 60,
  // Maximum regeneration attempts per section
  MAX_REGENERATION_ATTEMPTS: 2,
  // Category weights for quality scoring
  WEIGHTS: {
    dataAccuracy: 25,
    tableQuality: 20,
    codeQuality: 20,
    consistency: 20,
    completeness: 15,
  },
} as const;

// Required table columns by section
export const REQUIRED_TABLE_COLUMNS = {
  'error_handling': {
    'HTTP_DTS_MAPPING': ['HTTP Status', 'Status Message', 'Description', 'DTS Error Code', 'Retryable', 'Resolution Steps'],
    'RETRY_STRATEGY': ['Failure Type', 'Example Codes', 'Retry?', 'Max Retries'],
  },
  'supported_objects': {
    'COMPETITOR_COMPARISON': ['Feature/Object', 'Platform', 'Fivetran', 'Airbyte', 'CData'],
    'CORE_OBJECTS': ['Object', 'Endpoint', 'Incremental', 'Reason'],
  },
  'data_type_mapping': {
    'TYPE_MAPPING': ['Source Type', 'JSON Type', 'BigQuery Type', 'Snowflake Type', 'Notes'],
  },
  'rate_limits': {
    'RATE_LIMITS': ['Limit Type', 'Value', 'Scope', 'Reset Period'],
    'PAGINATION': ['Strategy', 'Parameter', 'Example', 'Use Case'],
  },
} as const;

// DTS Error Codes for validation
export const DTS_ERROR_CODES = [
  'INVALID_ARGUMENT',
  'UNAUTHENTICATED',
  'PERMISSION_DENIED',
  'NOT_FOUND',
  'ABORTED',
  'RESOURCE_EXHAUSTED',
  'DEADLINE_EXCEEDED',
  'UNAVAILABLE',
  'UNIMPLEMENTED',
  'INTERNAL',
] as const;

export type DtsErrorCode = typeof DTS_ERROR_CODES[number];
