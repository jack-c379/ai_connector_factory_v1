// PRD Agent - Product Requirements Document generator

import { BaseAgent, AgentSection, GenerationContext } from './base-agent.ts';
import { LlmService } from '../services/llm-service.ts';
import { ProgressService } from '../services/progress-service.ts';
import { QualityService } from '../services/quality-service.ts';
import { PromptConfigService } from '../services/prompt-config-service.ts';

// Import section prompts
import { executiveSummaryPrompt } from '../prompts/prd/section-executive-summary.ts';
import { problemStatementPrompt } from '../prompts/prd/section-problem-statement.ts';
import { goalsObjectivesPrompt } from '../prompts/prd/section-goals-objectives.ts';
import { competitiveLandscapePrompt } from '../prompts/prd/section-competitive-landscape.ts';
import { userStoriesPrompt } from '../prompts/prd/section-user-stories.ts';
import { functionalRequirementsPrompt } from '../prompts/prd/section-functional-requirements.ts';
import { technicalRequirementsPrompt } from '../prompts/prd/section-technical-requirements.ts';
import { apiIntegrationPrompt } from '../prompts/prd/section-api-integration.ts';
import { assumptionsDependenciesPrompt } from '../prompts/prd/section-assumptions-dependencies.ts';
import { successMetricsPrompt } from '../prompts/prd/section-success-metrics.ts';
import { timelinePrompt } from '../prompts/prd/section-timeline.ts';
import { risksPrompt } from '../prompts/prd/section-risks.ts';

export class PrdAgent extends BaseAgent {
  protected agentType = 'prd' as const;

  constructor(
    llmService: LlmService,
    progressService: ProgressService,
    qualityService?: QualityService,
    promptConfigService?: PromptConfigService,
    customPromptConfigId?: string
  ) {
    super(llmService, progressService, qualityService, promptConfigService, customPromptConfigId);
  }

  get agentName(): string {
    return 'Product Requirements Document';
  }

  getSections(): AgentSection[] {
    return [
      { id: 'executive_summary', title: '1. Executive Summary', order: 1, required: true },
      { id: 'problem_statement', title: '2. Problem Statement & Opportunity', order: 2, required: true },
      { id: 'goals_objectives', title: '3. Goals & Objectives', order: 3, required: true },
      { id: 'competitive_landscape', title: '4. Competitive Landscape', order: 4, required: true },
      { id: 'user_stories', title: '5. User Stories & Requirements', order: 5, required: true },
      { id: 'functional_requirements', title: '6. Functional Requirements', order: 6, required: true },
      { id: 'technical_requirements', title: '7. Technical Requirements & Architecture', order: 7, required: true },
      { id: 'api_integration', title: '8. API Integration Specification', order: 8, required: true },
      { id: 'assumptions_dependencies', title: '9. Assumptions & Dependencies', order: 9, required: true },
      { id: 'success_metrics', title: '10. Success Metrics & KPIs', order: 10, required: true },
      { id: 'timeline', title: '11. Timeline & Milestones', order: 11, required: true },
      { id: 'risks', title: '12. Risks & Mitigations', order: 12, required: true },
    ];
  }

  buildSectionPrompt(section: AgentSection, context: GenerationContext): string {
    const promptBuilders: Record<string, (ctx: GenerationContext) => string> = {
      executive_summary: executiveSummaryPrompt,
      problem_statement: problemStatementPrompt,
      goals_objectives: goalsObjectivesPrompt,
      competitive_landscape: competitiveLandscapePrompt,
      user_stories: userStoriesPrompt,
      functional_requirements: functionalRequirementsPrompt,
      technical_requirements: technicalRequirementsPrompt,
      api_integration: apiIntegrationPrompt,
      assumptions_dependencies: assumptionsDependenciesPrompt,
      success_metrics: successMetricsPrompt,
      timeline: timelinePrompt,
      risks: risksPrompt,
    };

    const builder = promptBuilders[section.id];
    if (!builder) {
      throw new Error(`No prompt builder found for section: ${section.id}`);
    }

    return builder(context);
  }
}
