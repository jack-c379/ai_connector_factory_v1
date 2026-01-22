// Document-related types

export interface Document {
  platformName: string;
  version: string;
  agentType: 'system_analysis' | 'prd' | 'tdd';
  generatedAt: string;
  sections: DocumentSection[];
}

export interface DocumentSection {
  id: string;
  title: string;
  content: string;
  order: number;
  metadata?: {
    tokensUsed?: number;
    generatedAt?: string;
    confidenceScore?: number;
  };
}

export interface DocumentExportOptions {
  format: 'markdown' | 'pdf' | 'html';
  includeTableOfContents?: boolean;
  includeMermaidDiagrams?: boolean;
}
