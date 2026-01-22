// Verification Agent - Document quality validation and verification
// Runs AFTER all 3 document agents complete
// Performs: consistency checks, hallucination detection, table validation, code syntax verification

import { LlmService } from '../services/llm-service.ts';
import { ProgressService } from '../services/progress-service.ts';
import { QualityService, SectionQuality } from '../services/quality-service.ts';

import { dataConsistencyPrompt } from '../prompts/verification/section-data-consistency.ts';
import { hallucinationCheckPrompt } from '../prompts/verification/section-hallucination-check.ts';
import { tableValidationPrompt } from '../prompts/verification/section-table-validation.ts';
import { codeSyntaxCheckPrompt } from '../prompts/verification/section-code-syntax-check.ts';
import { crossReferenceCheckPrompt } from '../prompts/verification/section-cross-reference-check.ts';
import { qualityScoringPrompt } from '../prompts/verification/section-quality-scoring.ts';

export interface VerificationSection {
  id: string;
  title: string;
  order: number;
  required: boolean;
}

export interface AgentResult {
  sections: Record<string, string>;
  totalTokens: number;
  durationMs: number;
}

export interface VerificationContext {
  jobId: string;
  extractedData: Record<string, unknown>;
  systemAnalysis?: AgentResult;
  prd?: AgentResult;
  tdd?: AgentResult;
}

export interface VerificationIssue {
  type: string;
  severity: 'critical' | 'warning' | 'info';
  location: string;
  sectionId: string;
  agentType: string;
  message: string;
  expected?: string;
  found?: string;
  suggestedFix?: string;
}

export interface RegenerationRequest {
  agentType: string;
  sectionId: string;
  reason: string;
  priority: 'high' | 'medium' | 'low';
  previousScore: number;
  feedbackForRegeneration: string;
}

export interface VerificationResult {
  jobId: string;
  overallScore: number;
  status: 'passed' | 'warnings' | 'failed';
  passed: boolean;
  sections: Record<string, string>;
  sectionScores: SectionQuality[];
  issues: VerificationIssue[];
  criticalIssues: VerificationIssue[];
  warnings: VerificationIssue[];
  sectionsToRegenerate: RegenerationRequest[];
  recommendations: string[];
  summary: string;
  totalTokens: number;
  durationMs: number;
}

const VERIFICATION_SECTIONS: VerificationSection[] = [
  { id: 'data_consistency', title: '1. Data Consistency Verification', order: 1, required: true },
  { id: 'hallucination_check', title: '2. Hallucination Detection', order: 2, required: true },
  { id: 'table_validation', title: '3. Table Structure Validation', order: 3, required: true },
  { id: 'code_syntax_check', title: '4. Code Syntax Verification', order: 4, required: true },
  { id: 'cross_reference_check', title: '5. Cross-Reference Validation', order: 5, required: true },
  { id: 'quality_scoring', title: '6. Quality Scoring & Report', order: 6, required: true },
];

const PASS_THRESHOLD = 80;

export class VerificationAgent {
  private agentType = 'verification' as const;

  constructor(
    private llmService: LlmService,
    private progressService: ProgressService,
    private qualityService: QualityService
  ) {}

  getSections(): VerificationSection[] {
    return VERIFICATION_SECTIONS;
  }

  async verify(
    jobId: string,
    context: VerificationContext
  ): Promise<VerificationResult> {
    const startTime = Date.now();
    let totalTokens = 0;
    const sections: Record<string, string> = {};
    const allIssues: VerificationIssue[] = [];
    const sectionScores: SectionQuality[] = [];

    // Collect all generated sections for verification
    const generatedSections = this.collectGeneratedSections(context);

    // Build verification context for prompts
    const verificationCtx = {
      jobId,
      extractedData: context.extractedData,
      generatedSections,
      systemAnalysis: context.systemAnalysis,
      prd: context.prd,
      tdd: context.tdd,
      verificationResults: {} as Record<string, string>,
    };

    // Run each verification section
    for (const section of VERIFICATION_SECTIONS) {
      try {
        // Update progress
        await this.progressService.updateSection(
          jobId,
          this.agentType,
          section.id,
          section.order,
          'in_progress'
        );

        // Generate verification for this section
        const prompt = this.buildSectionPrompt(section.id, verificationCtx);
        const { content, tokensUsed } = await this.llmService.generateWithAnthropic(prompt, {
          temperature: 0.3, // Lower temperature for more consistent verification
          maxTokens: 4000,
        });

        sections[section.id] = content;
        totalTokens += tokensUsed;

        // Store result for use in subsequent sections
        verificationCtx.verificationResults[section.id] = content;

        // Parse issues from verification content
        const sectionIssues = this.parseIssuesFromContent(content, section.id);
        allIssues.push(...sectionIssues);

        // Validate section quality
        const sectionQuality = this.qualityService.validateSection(
          section.id,
          content,
          this.agentType,
          context.extractedData
        );
        sectionScores.push(sectionQuality);

        // Update progress as completed
        await this.progressService.updateSection(
          jobId,
          this.agentType,
          section.id,
          section.order,
          'completed',
          content,
          tokensUsed
        );

      } catch (error) {
        console.error(`Verification section ${section.id} failed:`, error);
        await this.progressService.updateSection(
          jobId,
          this.agentType,
          section.id,
          section.order,
          'failed',
          undefined,
          undefined,
          error instanceof Error ? error.message : 'Unknown error'
        );
      }
    }

    // Calculate overall quality score
    const consistencyScore = this.extractConsistencyScore(sections.cross_reference_check || '');
    const qualityScore = this.qualityService.calculateQualityScore(sectionScores, consistencyScore);

    // Categorize issues
    const criticalIssues = allIssues.filter(i => i.severity === 'critical');
    const warnings = allIssues.filter(i => i.severity === 'warning');

    // Determine sections needing regeneration
    const sectionsToRegenerate = this.determineSectionsToRegenerate(
      context,
      allIssues,
      sectionScores
    );

    // Generate recommendations
    const recommendations = this.generateRecommendations(allIssues, qualityScore.overall);

    // Build summary
    const summary = this.buildSummary(qualityScore, criticalIssues.length, warnings.length);

    const durationMs = Date.now() - startTime;

    return {
      jobId,
      overallScore: qualityScore.overall,
      status: qualityScore.status,
      passed: qualityScore.overall >= PASS_THRESHOLD && criticalIssues.length === 0,
      sections,
      sectionScores,
      issues: allIssues,
      criticalIssues,
      warnings,
      sectionsToRegenerate,
      recommendations,
      summary,
      totalTokens,
      durationMs,
    };
  }

  private buildSectionPrompt(sectionId: string, ctx: typeof this.verify extends (j: string, c: infer C) => unknown ? C & { verificationResults: Record<string, string>; generatedSections: Array<{ id: string; agentType: string; title: string; content: string; order: number }> } : never): string {
    switch (sectionId) {
      case 'data_consistency':
        return dataConsistencyPrompt(ctx);
      case 'hallucination_check':
        return hallucinationCheckPrompt(ctx);
      case 'table_validation':
        return tableValidationPrompt(ctx);
      case 'code_syntax_check':
        return codeSyntaxCheckPrompt(ctx);
      case 'cross_reference_check':
        return crossReferenceCheckPrompt(ctx);
      case 'quality_scoring':
        return qualityScoringPrompt(ctx);
      default:
        throw new Error(`Unknown verification section: ${sectionId}`);
    }
  }

  private collectGeneratedSections(context: VerificationContext): Array<{
    id: string;
    agentType: string;
    title: string;
    content: string;
    order: number;
  }> {
    const sections: Array<{
      id: string;
      agentType: string;
      title: string;
      content: string;
      order: number;
    }> = [];

    // Collect from System Analysis
    if (context.systemAnalysis?.sections) {
      Object.entries(context.systemAnalysis.sections).forEach(([id, content], index) => {
        sections.push({
          id,
          agentType: 'system_analysis',
          title: id.replace(/_/g, ' '),
          content,
          order: index + 1,
        });
      });
    }

    // Collect from PRD
    if (context.prd?.sections) {
      Object.entries(context.prd.sections).forEach(([id, content], index) => {
        sections.push({
          id,
          agentType: 'prd',
          title: id.replace(/_/g, ' '),
          content,
          order: index + 1,
        });
      });
    }

    // Collect from TDD
    if (context.tdd?.sections) {
      Object.entries(context.tdd.sections).forEach(([id, content], index) => {
        sections.push({
          id,
          agentType: 'tdd',
          title: id.replace(/_/g, ' '),
          content,
          order: index + 1,
        });
      });
    }

    return sections;
  }

  private parseIssuesFromContent(content: string, verificationSectionId: string): VerificationIssue[] {
    const issues: VerificationIssue[] = [];

    // Try to parse JSON from the content
    const jsonMatch = content.match(/```json\s*([\s\S]*?)```/);
    if (jsonMatch && jsonMatch[1]) {
      try {
        const parsed = JSON.parse(jsonMatch[1].trim());

        // Handle different response formats
        if (parsed.issues && Array.isArray(parsed.issues)) {
          for (const issue of parsed.issues) {
            issues.push({
              type: issue.type || 'unknown',
              severity: issue.severity || 'warning',
              location: issue.location || verificationSectionId,
              sectionId: issue.sectionId || issue.section || 'unknown',
              agentType: issue.agentType || 'unknown',
              message: issue.message || issue.reason || 'No description',
              expected: issue.expected,
              found: issue.found,
              suggestedFix: issue.suggestedFix || issue.fix,
            });
          }
        }

        if (parsed.hallucinationsFound && Array.isArray(parsed.hallucinationsFound)) {
          for (const h of parsed.hallucinationsFound) {
            issues.push({
              type: 'hallucination',
              severity: h.severity || 'critical',
              location: h.location || 'unknown',
              sectionId: h.location || 'unknown',
              agentType: 'unknown',
              message: h.reason || h.content || 'Hallucination detected',
              found: h.content,
              suggestedFix: 'Remove or verify against source documentation',
            });
          }
        }

        if (parsed.tablesValidated && Array.isArray(parsed.tablesValidated)) {
          for (const table of parsed.tablesValidated) {
            if (!table.valid && table.issues) {
              for (const issue of table.issues) {
                issues.push({
                  type: 'invalid_table',
                  severity: 'warning',
                  location: table.section || 'unknown',
                  sectionId: table.section || 'unknown',
                  agentType: 'unknown',
                  message: issue,
                  suggestedFix: 'Add missing columns or fix table structure',
                });
              }
            }
          }
        }

        if (parsed.codeBlocksValidated && Array.isArray(parsed.codeBlocksValidated)) {
          for (const block of parsed.codeBlocksValidated) {
            if (!block.syntaxValid && block.issues) {
              for (const issue of block.issues) {
                issues.push({
                  type: 'syntax_error',
                  severity: issue.severity || 'warning',
                  location: block.location || 'unknown',
                  sectionId: block.location || 'unknown',
                  agentType: 'unknown',
                  message: issue.issue || issue,
                  suggestedFix: issue.fix,
                });
              }
            }
          }
        }

        if (parsed.crossReferences && Array.isArray(parsed.crossReferences)) {
          for (const ref of parsed.crossReferences) {
            if (!ref.consistent && ref.discrepancies) {
              for (const discrepancy of ref.discrepancies) {
                issues.push({
                  type: 'inconsistency',
                  severity: 'warning',
                  location: ref.documents?.join(' vs ') || 'cross-reference',
                  sectionId: ref.topic || 'unknown',
                  agentType: 'multiple',
                  message: discrepancy,
                  suggestedFix: 'Align content across documents',
                });
              }
            }
          }
        }

      } catch (e) {
        // JSON parsing failed, try to extract issues from text
        console.warn('Failed to parse verification JSON:', e);
      }
    }

    return issues;
  }

  private extractConsistencyScore(crossReferenceContent: string): number {
    const jsonMatch = crossReferenceContent.match(/```json\s*([\s\S]*?)```/);
    if (jsonMatch && jsonMatch[1]) {
      try {
        const parsed = JSON.parse(jsonMatch[1].trim());
        if (typeof parsed.score === 'number') {
          return parsed.score;
        }
      } catch {
        // Ignore parse errors
      }
    }
    return 70; // Default score if not extractable
  }

  private determineSectionsToRegenerate(
    context: VerificationContext,
    issues: VerificationIssue[],
    _sectionScores: SectionQuality[]
  ): RegenerationRequest[] {
    const requests: RegenerationRequest[] = [];

    // Group issues by section
    const issuesBySectionAndAgent = new Map<string, VerificationIssue[]>();
    for (const issue of issues) {
      const key = `${issue.agentType}:${issue.sectionId}`;
      if (!issuesBySectionAndAgent.has(key)) {
        issuesBySectionAndAgent.set(key, []);
      }
      issuesBySectionAndAgent.get(key)!.push(issue);
    }

    // Determine which sections need regeneration
    for (const [key, sectionIssues] of issuesBySectionAndAgent) {
      const parts = key.split(':');
      const agentType = parts[0];
      const sectionId = parts[1];

      // Skip if not a valid agent or missing sectionId
      if (!agentType || !sectionId || !['system_analysis', 'prd', 'tdd'].includes(agentType)) continue;

      const criticalCount = sectionIssues.filter(i => i.severity === 'critical').length;
      const warningCount = sectionIssues.filter(i => i.severity === 'warning').length;

      // Calculate priority
      let priority: 'high' | 'medium' | 'low' = 'low';
      if (criticalCount > 0) {
        priority = 'high';
      } else if (warningCount >= 3) {
        priority = 'medium';
      }

      // Only regenerate if there are significant issues
      if (criticalCount > 0 || warningCount >= 2) {
        // Get current content for feedback
        const agentResult = context[agentType as keyof VerificationContext] as AgentResult | undefined;
        const currentContent = agentResult?.sections?.[sectionId] || '';
        const contentPreview = currentContent.substring(0, 500);

        const feedback = sectionIssues
          .map(i => `- [${i.severity.toUpperCase()}] ${i.message}${i.suggestedFix ? ` (Fix: ${i.suggestedFix})` : ''}`)
          .join('\n');

        requests.push({
          agentType,
          sectionId,
          reason: `${criticalCount} critical issues, ${warningCount} warnings`,
          priority,
          previousScore: 100 - (criticalCount * 20) - (warningCount * 5),
          feedbackForRegeneration: `Previous content (preview):\n${contentPreview}\n\nIssues to fix:\n${feedback}`,
        });
      }
    }

    // Sort by priority (high first)
    requests.sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });

    return requests;
  }

  private generateRecommendations(issues: VerificationIssue[], overallScore: number): string[] {
    const recommendations: string[] = [];

    // Score-based recommendations
    if (overallScore < PASS_THRESHOLD) {
      recommendations.push(
        `Overall quality score (${overallScore}) is below the 80% threshold. Review and address critical issues.`
      );
    }

    // Issue-type based recommendations
    const issueTypes = new Set(issues.map(i => i.type));

    if (issueTypes.has('hallucination')) {
      recommendations.push(
        'Hallucinations detected. Verify all technical claims against source documentation.'
      );
    }

    if (issueTypes.has('invalid_table')) {
      recommendations.push(
        'Some tables are missing required columns. Ensure all tables follow the standard format.'
      );
    }

    if (issueTypes.has('syntax_error')) {
      recommendations.push(
        'Java code syntax errors found. Review code examples for proper syntax and exception handling.'
      );
    }

    if (issueTypes.has('inconsistency')) {
      recommendations.push(
        'Inconsistencies found between documents. Ensure System Analysis, PRD, and TDD are aligned.'
      );
    }

    // Check for missing critical sections
    const criticalIssues = issues.filter(i => i.severity === 'critical');
    if (criticalIssues.length > 0) {
      recommendations.push(
        `${criticalIssues.length} critical issue(s) require immediate attention before document approval.`
      );
    }

    return recommendations;
  }

  private buildSummary(
    qualityScore: { overall: number; status: string },
    criticalCount: number,
    warningCount: number
  ): string {
    const status = qualityScore.status.toUpperCase();
    const emoji = qualityScore.status === 'passed' ? 'PASS' : qualityScore.status === 'warnings' ? 'WARN' : 'FAIL';

    return `[${emoji}] Document Verification ${status}
Overall Score: ${qualityScore.overall}/100
Critical Issues: ${criticalCount}
Warnings: ${warningCount}
Threshold: ${PASS_THRESHOLD}%`;
  }
}
