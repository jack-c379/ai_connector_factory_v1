// Agent-related types
// Enhanced with verification agent support

import type { ExtractedData, VerificationIssue } from './job';

export interface AgentSection {
  id: string;
  title: string;
  order: number;
  required: boolean;
}

export interface AgentConfig {
  type: 'system_analysis' | 'prd' | 'tdd' | 'verification';
  name: string;
  description: string;
  sections: AgentSection[];
}

export interface GenerationContext {
  extractedData: ExtractedData;
  platformName: string;
  selectedVersion: string;
  additionalNotes?: string;
  previousSections?: Record<string, string>;
  dependencies?: {
    systemAnalysis?: string;
    prd?: string;
  };
}

export interface SectionPromptBuilder {
  (context: GenerationContext): string;
}

export interface AgentResult {
  agentType: string;
  sections: Array<{
    id: string;
    title: string;
    content: string;
    order: number;
    qualityScore?: number;
    regenerationCount?: number;
  }>;
  totalTokens: number;
  generatedAt: string;
  overallQualityScore?: number;
}

// Quality validation types
export const QUALITY_THRESHOLDS = {
  PASS_THRESHOLD: 80,
  WARNING_THRESHOLD: 70,
  MAX_REGENERATION_ATTEMPTS: 2,
} as const;

export interface SectionValidationResult {
  sectionId: string;
  isValid: boolean;
  qualityScore: number;
  issues: VerificationIssue[];
  shouldRegenerate: boolean;
}
