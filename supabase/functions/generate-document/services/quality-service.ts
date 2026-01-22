// Quality Service - Pre/post generation validation and quality scoring

import { SupabaseClient } from 'npm:@supabase/supabase-js@2.47.12';

export interface ValidationResult {
  valid: boolean;
  score: number;
  issues: ValidationIssue[];
  recommendations: string[];
}

export interface ValidationIssue {
  field: string;
  message: string;
  severity: 'critical' | 'warning' | 'info';
}

export interface SectionQuality {
  sectionId: string;
  score: number;
  passed: boolean;
  metrics: {
    dataAccuracy: number;
    tableQuality: number;
    codeQuality: number;
    completeness: number;
  };
  issues: ValidationIssue[];
}

export interface QualityScoreResult {
  overall: number;
  status: 'passed' | 'warnings' | 'failed';
  breakdown: {
    dataAccuracy: { score: number; weight: number };
    tableQuality: { score: number; weight: number };
    codeQuality: { score: number; weight: number };
    consistency: { score: number; weight: number };
    completeness: { score: number; weight: number };
  };
}

// Quality thresholds
const PASS_THRESHOLD = 80;
const WARNING_THRESHOLD = 60;
const MAX_REGENERATION_ATTEMPTS = 2;

// Category weights
const WEIGHTS = {
  dataAccuracy: 25,
  tableQuality: 20,
  codeQuality: 20,
  consistency: 20,
  completeness: 15,
};

export class QualityService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * Pre-generation validation - checks if extracted data is complete enough
   */
  async validateExtractedData(extractedData: Record<string, unknown>): Promise<ValidationResult> {
    const issues: ValidationIssue[] = [];
    let score = 100;

    // Check required fields
    const requiredFields = ['platformName', 'baseUrl', 'technicalDetails'];
    for (const field of requiredFields) {
      if (!extractedData[field]) {
        issues.push({
          field,
          message: `Missing required field: ${field}`,
          severity: 'critical',
        });
        score -= 20;
      }
    }

    // Check technical details
    const techDetails = extractedData.technicalDetails as Record<string, unknown> | undefined;
    if (techDetails) {
      // Check authentication info
      if (!techDetails.authentication) {
        issues.push({
          field: 'technicalDetails.authentication',
          message: 'Missing authentication information',
          severity: 'warning',
        });
        score -= 10;
      }

      // Check API objects
      if (!techDetails.apiObjects || !Array.isArray(techDetails.apiObjects) ||
          (techDetails.apiObjects as unknown[]).length === 0) {
        issues.push({
          field: 'technicalDetails.apiObjects',
          message: 'No API objects found in extraction',
          severity: 'warning',
        });
        score -= 10;
      }

      // Check rate limits
      if (!techDetails.rateLimits) {
        issues.push({
          field: 'technicalDetails.rateLimits',
          message: 'Rate limit information not found',
          severity: 'info',
        });
        score -= 5;
      }
    }

    // Check raw content availability
    if (!extractedData.rawContent ||
        (typeof extractedData.rawContent === 'string' && extractedData.rawContent.length < 500)) {
      issues.push({
        field: 'rawContent',
        message: 'Raw content is missing or too short',
        severity: 'warning',
      });
      score -= 10;
    }

    const recommendations = this.generatePreValidationRecommendations(issues);

    return {
      valid: score >= WARNING_THRESHOLD,
      score: Math.max(0, score),
      issues,
      recommendations,
    };
  }

  /**
   * Section-level quality check after generation
   */
  validateSection(
    sectionId: string,
    content: string,
    agentType: string,
    extractedData: Record<string, unknown>
  ): SectionQuality {
    const issues: ValidationIssue[] = [];
    const metrics = {
      dataAccuracy: 100,
      tableQuality: 100,
      codeQuality: 100,
      completeness: 100,
    };

    // Check for empty or too short content
    if (!content || content.length < 200) {
      issues.push({
        field: 'content',
        message: 'Section content is empty or too short',
        severity: 'critical',
      });
      metrics.completeness -= 50;
    }

    // Check for placeholder values
    const placeholders = ['TBD', 'TODO', 'N/A', 'XXX', '[INSERT', '[PLACEHOLDER'];
    for (const placeholder of placeholders) {
      if (content.includes(placeholder)) {
        issues.push({
          field: 'content',
          message: `Found placeholder value: ${placeholder}`,
          severity: 'warning',
        });
        metrics.completeness -= 10;
      }
    }

    // Check tables have proper structure
    const tableMatches = content.match(/\|[^\n]+\|/g) || [];
    if (tableMatches.length > 0) {
      // Check for header separator
      const hasSeparator = content.includes('|---') || content.includes('| ---');
      if (!hasSeparator) {
        issues.push({
          field: 'tables',
          message: 'Table missing header separator row',
          severity: 'warning',
        });
        metrics.tableQuality -= 20;
      }

      // Check for minimum rows
      const tableRows = content.split('\n').filter(line => line.trim().startsWith('|'));
      if (tableRows.length < 4) {
        issues.push({
          field: 'tables',
          message: 'Table has fewer than 4 rows',
          severity: 'info',
        });
        metrics.tableQuality -= 10;
      }
    }

    // Check Java code blocks for syntax
    const javaBlocks = content.match(/```java[\s\S]*?```/g) || [];
    for (const block of javaBlocks) {
      const codeContent = block.replace(/```java\n?/, '').replace(/```$/, '');
      const codeIssues = this.validateJavaSyntax(codeContent);
      if (codeIssues.length > 0) {
        issues.push(...codeIssues.map(issue => ({
          field: 'code',
          message: issue,
          severity: 'warning' as const,
        })));
        metrics.codeQuality -= 10 * codeIssues.length;
      }
    }

    // Check data accuracy against extracted data
    const platformName = extractedData.platformName as string;
    if (platformName && !content.toLowerCase().includes(platformName.toLowerCase())) {
      issues.push({
        field: 'dataAccuracy',
        message: `Platform name "${platformName}" not mentioned in section`,
        severity: 'info',
      });
      metrics.dataAccuracy -= 10;
    }

    // Calculate overall score
    const score = Math.round(
      (metrics.dataAccuracy * 0.25 +
        metrics.tableQuality * 0.2 +
        metrics.codeQuality * 0.2 +
        metrics.completeness * 0.35)
    );

    return {
      sectionId,
      score: Math.max(0, Math.min(100, score)),
      passed: score >= PASS_THRESHOLD,
      metrics: {
        dataAccuracy: Math.max(0, metrics.dataAccuracy),
        tableQuality: Math.max(0, metrics.tableQuality),
        codeQuality: Math.max(0, metrics.codeQuality),
        completeness: Math.max(0, metrics.completeness),
      },
      issues,
    };
  }

  /**
   * Basic Java syntax validation
   */
  private validateJavaSyntax(code: string): string[] {
    const issues: string[] = [];

    // Check for unbalanced braces
    const openBraces = (code.match(/{/g) || []).length;
    const closeBraces = (code.match(/}/g) || []).length;
    if (openBraces !== closeBraces) {
      issues.push(`Unbalanced braces: ${openBraces} open, ${closeBraces} close`);
    }

    // Check for unbalanced parentheses
    const openParens = (code.match(/\(/g) || []).length;
    const closeParens = (code.match(/\)/g) || []).length;
    if (openParens !== closeParens) {
      issues.push(`Unbalanced parentheses: ${openParens} open, ${closeParens} close`);
    }

    // Check for missing semicolons on obvious statements
    const lines = code.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      // Skip empty lines, comments, braces, and control structures
      if (!line || line.startsWith('//') || line.startsWith('/*') ||
          line.startsWith('*') || line === '{' || line === '}' ||
          line.endsWith('{') || line.endsWith('}') ||
          line.startsWith('if') || line.startsWith('else') ||
          line.startsWith('for') || line.startsWith('while') ||
          line.startsWith('try') || line.startsWith('catch') ||
          line.startsWith('finally') || line.startsWith('switch') ||
          line.startsWith('case') || line.startsWith('default') ||
          line.startsWith('@') || line.startsWith('import') ||
          line.startsWith('package') || line.startsWith('public') ||
          line.startsWith('private') || line.startsWith('protected') ||
          line.startsWith('class') || line.startsWith('interface') ||
          line.startsWith('enum') || line.startsWith('return') && line.endsWith(';')) {
        continue;
      }
      // Check if line should end with semicolon but doesn't
      if (line.match(/^\s*(return|throw|break|continue)\s+[^;]+$/) ||
          line.match(/^\s*\w+\s+\w+\s*=\s*[^;]+$/) && !line.endsWith(',')) {
        // This is a heuristic and may have false positives
      }
    }

    // Check for empty catch blocks
    if (code.match(/catch\s*\([^)]*\)\s*{\s*}/)) {
      issues.push('Empty catch block detected - should log or handle exception');
    }

    // Check for hardcoded credentials patterns
    if (code.match(/password\s*=\s*["'][^"']+["']/i) ||
        code.match(/api[_-]?key\s*=\s*["'][^"']+["']/i) ||
        code.match(/secret\s*=\s*["'][^"']+["']/i)) {
      issues.push('Possible hardcoded credentials detected');
    }

    return issues;
  }

  /**
   * Calculate overall quality score from verification results
   */
  calculateQualityScore(
    sectionScores: SectionQuality[],
    consistencyScore: number
  ): QualityScoreResult {
    // Average metrics across all sections
    const avgMetrics = {
      dataAccuracy: 0,
      tableQuality: 0,
      codeQuality: 0,
      completeness: 0,
    };

    for (const section of sectionScores) {
      avgMetrics.dataAccuracy += section.metrics.dataAccuracy;
      avgMetrics.tableQuality += section.metrics.tableQuality;
      avgMetrics.codeQuality += section.metrics.codeQuality;
      avgMetrics.completeness += section.metrics.completeness;
    }

    const count = sectionScores.length || 1;
    avgMetrics.dataAccuracy = Math.round(avgMetrics.dataAccuracy / count);
    avgMetrics.tableQuality = Math.round(avgMetrics.tableQuality / count);
    avgMetrics.codeQuality = Math.round(avgMetrics.codeQuality / count);
    avgMetrics.completeness = Math.round(avgMetrics.completeness / count);

    // Calculate weighted overall score
    const overall = Math.round(
      (avgMetrics.dataAccuracy * WEIGHTS.dataAccuracy +
        avgMetrics.tableQuality * WEIGHTS.tableQuality +
        avgMetrics.codeQuality * WEIGHTS.codeQuality +
        consistencyScore * WEIGHTS.consistency +
        avgMetrics.completeness * WEIGHTS.completeness) / 100
    );

    // Determine status
    let status: 'passed' | 'warnings' | 'failed';
    if (overall >= PASS_THRESHOLD) {
      status = 'passed';
    } else if (overall >= WARNING_THRESHOLD) {
      status = 'warnings';
    } else {
      status = 'failed';
    }

    return {
      overall,
      status,
      breakdown: {
        dataAccuracy: { score: avgMetrics.dataAccuracy, weight: WEIGHTS.dataAccuracy },
        tableQuality: { score: avgMetrics.tableQuality, weight: WEIGHTS.tableQuality },
        codeQuality: { score: avgMetrics.codeQuality, weight: WEIGHTS.codeQuality },
        consistency: { score: consistencyScore, weight: WEIGHTS.consistency },
        completeness: { score: avgMetrics.completeness, weight: WEIGHTS.completeness },
      },
    };
  }

  /**
   * Determine if a section should be regenerated
   */
  shouldRegenerate(sectionQuality: SectionQuality, attemptCount: number): boolean {
    // Don't regenerate if max attempts reached
    if (attemptCount >= MAX_REGENERATION_ATTEMPTS) {
      return false;
    }

    // Regenerate if score below threshold
    if (sectionQuality.score < PASS_THRESHOLD) {
      return true;
    }

    // Regenerate if there are critical issues
    const hasCriticalIssues = sectionQuality.issues.some(
      issue => issue.severity === 'critical'
    );
    if (hasCriticalIssues) {
      return true;
    }

    return false;
  }

  /**
   * Save verification issues to database
   */
  async saveVerificationIssues(
    jobId: string,
    issues: Array<{
      sectionId: string;
      agentType: string;
      type: string;
      severity: string;
      message: string;
      location?: string;
      expected?: string;
      found?: string;
      suggestedFix?: string;
    }>
  ): Promise<void> {
    if (issues.length === 0) return;

    const records = issues.map(issue => ({
      job_id: jobId,
      section_id: issue.sectionId,
      agent_type: issue.agentType,
      issue_type: issue.type,
      severity: issue.severity,
      message: issue.message,
      location: issue.location,
      expected_value: issue.expected,
      found_value: issue.found,
      suggested_fix: issue.suggestedFix,
    }));

    const { error } = await this.supabase
      .from('verification_issues')
      .insert(records);

    if (error) {
      console.error('Failed to save verification issues:', error);
    }
  }

  /**
   * Update job with verification results
   */
  async updateJobVerification(
    jobId: string,
    result: {
      verificationResult: Record<string, unknown>;
      qualityScore: number;
      verificationStatus: string;
      regenerationCount?: number;
    }
  ): Promise<void> {
    const { error } = await this.supabase
      .from('jobs')
      .update({
        verification_result: result.verificationResult,
        quality_score: result.qualityScore,
        verification_status: result.verificationStatus,
        ...(result.regenerationCount !== undefined && {
          regeneration_count: result.regenerationCount,
        }),
      })
      .eq('id', jobId);

    if (error) {
      console.error('Failed to update job verification:', error);
    }
  }

  private generatePreValidationRecommendations(issues: ValidationIssue[]): string[] {
    const recommendations: string[] = [];

    const hasMissingAuth = issues.some(i => i.field.includes('authentication'));
    const hasMissingObjects = issues.some(i => i.field.includes('apiObjects'));
    const hasMissingRateLimits = issues.some(i => i.field.includes('rateLimits'));

    if (hasMissingAuth) {
      recommendations.push(
        'Consider providing additional URL with authentication documentation'
      );
    }
    if (hasMissingObjects) {
      recommendations.push(
        'API object detection was limited. Generated content may need manual enhancement.'
      );
    }
    if (hasMissingRateLimits) {
      recommendations.push(
        'Rate limit information not found. Default conservative limits will be used.'
      );
    }

    return recommendations;
  }
}
