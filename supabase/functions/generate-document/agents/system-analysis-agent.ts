// System Analysis Agent - Technical documentation generator

import { BaseAgent, AgentSection, GenerationContext } from './base-agent.ts';
import { LlmService } from '../services/llm-service.ts';
import { ProgressService } from '../services/progress-service.ts';
import { QualityService } from '../services/quality-service.ts';
import { PromptConfigService } from '../services/prompt-config-service.ts';

// Import section prompts
import { overviewPrompt } from '../prompts/system-analysis/section-overview.ts';
import { authenticationPrompt } from '../prompts/system-analysis/section-authentication.ts';
import { apiArchitecturePrompt } from '../prompts/system-analysis/section-api-architecture.ts';
import { apiObjectsPrompt } from '../prompts/system-analysis/section-api-objects.ts';
import { paginationPrompt } from '../prompts/system-analysis/section-pagination.ts';
import { errorHandlingPrompt } from '../prompts/system-analysis/section-error-handling.ts';
import { dataTypesPrompt } from '../prompts/system-analysis/section-data-types.ts';
import { syncStrategiesPrompt } from '../prompts/system-analysis/section-sync-strategies.ts';
import { connectorDesignPrompt } from '../prompts/system-analysis/section-connector-design.ts';
import { recommendationsPrompt } from '../prompts/system-analysis/section-recommendations.ts';

export class SystemAnalysisAgent extends BaseAgent {
  protected agentType = 'system_analysis' as const;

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
    return 'System Analysis';
  }

  getSections(): AgentSection[] {
    return [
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
    ];
  }

  buildSectionPrompt(section: AgentSection, context: GenerationContext): string {
    const promptBuilders: Record<string, (ctx: GenerationContext) => string> = {
      overview: overviewPrompt,
      authentication: authenticationPrompt,
      api_architecture: apiArchitecturePrompt,
      api_objects: apiObjectsPrompt,
      pagination: paginationPrompt,
      error_handling: errorHandlingPrompt,
      data_types: dataTypesPrompt,
      sync_strategies: syncStrategiesPrompt,
      connector_design: connectorDesignPrompt,
      recommendations: recommendationsPrompt,
    };

    const builder = promptBuilders[section.id];
    if (!builder) {
      throw new Error(`No prompt builder found for section: ${section.id}`);
    }

    return builder(context);
  }
}
