// Agent configuration constants
// Enhanced with verification agent

import type { AgentConfig } from '../types/agent';

export const AGENT_CONFIGS: Record<string, AgentConfig> = {
  system_analysis: {
    type: 'system_analysis',
    name: 'System Analysis',
    description: 'Technical documentation covering platform overview, authentication, API architecture, data models, and implementation guidance',
    sections: [
      { id: 'overview', title: '1. Platform Overview & Executive Summary', order: 1, required: true },
      { id: 'authentication', title: '2. Authentication & Authorization', order: 2, required: true },
      { id: 'api_architecture', title: '3. API Architecture & Design', order: 3, required: true },
      { id: 'api_objects', title: '4. API Objects & Data Model', order: 4, required: true },
      { id: 'pagination', title: '5. Pagination & Rate Limiting', order: 5, required: true },
      { id: 'error_handling', title: '6. Error Handling & Recovery', order: 6, required: true },
      { id: 'data_types', title: '7. Data Types & Schema Mapping', order: 7, required: true },
      { id: 'sync_strategies', title: '8. Sync Strategies & Incremental Load', order: 8, required: true },
      { id: 'connector_design', title: '9. Connector Architecture Design', order: 9, required: true },
      { id: 'recommendations', title: '10. Implementation Recommendations & Next Steps', order: 10, required: true },
    ],
  },
  prd: {
    type: 'prd',
    name: 'Product Requirements Document',
    description: 'Business requirements document covering problem statement, goals, user stories, functional requirements, and project timeline',
    sections: [
      { id: 'executive_summary', title: '1. Executive Summary', order: 1, required: true },
      { id: 'problem_statement', title: '2. Problem Statement & Opportunity', order: 2, required: true },
      { id: 'goals_objectives', title: '3. Goals & Objectives', order: 3, required: true },
      { id: 'user_stories', title: '4. User Stories & Requirements', order: 4, required: true },
      { id: 'functional_requirements', title: '5. Functional Requirements', order: 5, required: true },
      { id: 'technical_requirements', title: '6. Technical Requirements & Architecture', order: 6, required: true },
      { id: 'api_integration', title: '7. API Integration Specification', order: 7, required: true },
      { id: 'success_metrics', title: '8. Success Metrics & KPIs', order: 8, required: true },
      { id: 'timeline', title: '9. Timeline & Milestones', order: 9, required: true },
      { id: 'risks', title: '10. Risks & Mitigations', order: 10, required: true },
    ],
  },
  tdd: {
    type: 'tdd',
    name: 'Technical Design Document',
    description: 'Technical implementation specification covering authentication, supported objects, data types, rate limits, error handling, and implementation approach',
    sections: [
      { id: 'authentication', title: '1. Authentication Mechanisms', order: 1, required: true },
      { id: 'supported_objects', title: '2. Supported Objects & Entities', order: 2, required: true },
      { id: 'fetching_methods', title: '3. Data Fetching Methods', order: 3, required: true },
      { id: 'data_type_mapping', title: '4. Data Type Mappings', order: 4, required: true },
      { id: 'rate_limits', title: '5. API Rate Limits & Pagination', order: 5, required: true },
      { id: 'error_handling', title: '6. Error Handling & Resolution', order: 6, required: true },
      { id: 'batching_strategies', title: '7. Batching Strategies', order: 7, required: true },
      { id: 'implementation_approach', title: '8. Implementation Approach', order: 8, required: true },
    ],
  },
  verification: {
    type: 'verification',
    name: 'Verification Agent',
    description: 'Quality validation agent that checks generated documents for accuracy, consistency, and completeness with 80+ quality threshold',
    sections: [
      { id: 'data_consistency', title: '1. Data Consistency Verification', order: 1, required: true },
      { id: 'hallucination_check', title: '2. Hallucination Detection', order: 2, required: true },
      { id: 'table_validation', title: '3. Table Structure Validation', order: 3, required: true },
      { id: 'code_syntax_check', title: '4. Code Syntax Verification', order: 4, required: true },
      { id: 'cross_reference_check', title: '5. Cross-Reference Validation', order: 5, required: true },
      { id: 'quality_scoring', title: '6. Quality Scoring & Report', order: 6, required: true },
    ],
  },
};

export const AGENT_TYPES = ['system_analysis', 'prd', 'tdd', 'verification'] as const;
export const GENERATION_AGENT_TYPES = ['system_analysis', 'prd', 'tdd'] as const;
export const DEFAULT_AGENT_TYPE = 'system_analysis';

// Quality thresholds
export const QUALITY_CONFIG = {
  PASS_THRESHOLD: 80,
  WARNING_THRESHOLD: 70,
  MAX_REGENERATION_ATTEMPTS: 2,
  WEIGHTS: {
    DATA_ACCURACY: 25,
    TABLE_QUALITY: 20,
    CODE_QUALITY: 20,
    CONSISTENCY: 20,
    COMPLETENESS: 15,
  },
} as const;
