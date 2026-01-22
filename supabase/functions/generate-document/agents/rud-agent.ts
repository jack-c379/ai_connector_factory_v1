// RUD Agent - Read-Update-Delete Implementation Document generator
// Based on reference: Stripe RUD (Detailed).docx structure

import { BaseAgent, AgentSection, GenerationContext } from './base-agent.ts';
import { LlmService } from '../services/llm-service.ts';
import { ProgressService } from '../services/progress-service.ts';
import { QualityService } from '../services/quality-service.ts';
import { PromptConfigService } from '../services/prompt-config-service.ts';

// Import section prompts
import { authenticationGuidePrompt } from '../prompts/rud/section-authentication-guide.ts';
import { objectDiscoveryPrompt } from '../prompts/rud/section-object-discovery.ts';
import { paginationImplementationPrompt } from '../prompts/rud/section-pagination-implementation.ts';
import { rateLimitHandlingPrompt } from '../prompts/rud/section-rate-limit-handling.ts';
import { incrementalSyncPrompt } from '../prompts/rud/section-incremental-sync.ts';
import { errorRetryStrategiesPrompt } from '../prompts/rud/section-error-retry-strategies.ts';
import { dataTypeHandlingPrompt } from '../prompts/rud/section-data-type-handling.ts';
import { sandboxProductionPrompt } from '../prompts/rud/section-sandbox-production.ts';
import { completeObjectReferencePrompt } from '../prompts/rud/section-complete-object-reference.ts';
import { troubleshootingGuidePrompt } from '../prompts/rud/section-troubleshooting-guide.ts';

export class RudAgent extends BaseAgent {
  protected agentType = 'rud' as const;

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
    return 'Implementation Guide (RUD)';
  }

  getSections(): AgentSection[] {
    return [
      { id: 'authentication_guide', title: '1. Authentication Implementation Guide', order: 1, required: true },
      { id: 'object_discovery', title: '2. Object Discovery & Schema Fetching', order: 2, required: true },
      { id: 'pagination_implementation', title: '3. Pagination Implementation', order: 3, required: true },
      { id: 'rate_limit_handling', title: '4. Rate Limit Handling', order: 4, required: true },
      { id: 'incremental_sync', title: '5. Incremental Sync Implementation', order: 5, required: true },
      { id: 'error_retry_strategies', title: '6. Error Handling & Retry Strategies', order: 6, required: true },
      { id: 'data_type_handling', title: '7. Data Type Handling & Nested Structures', order: 7, required: true },
      { id: 'sandbox_production', title: '8. Sandbox vs Production Differences', order: 8, required: true },
      { id: 'complete_object_reference', title: '9. Complete Object & Field Reference', order: 9, required: true },
      { id: 'troubleshooting_guide', title: '10. Troubleshooting Guide', order: 10, required: true },
    ];
  }

  buildSectionPrompt(section: AgentSection, context: GenerationContext): string {
    const promptBuilders: Record<string, (ctx: GenerationContext) => string> = {
      authentication_guide: authenticationGuidePrompt,
      object_discovery: objectDiscoveryPrompt,
      pagination_implementation: paginationImplementationPrompt,
      rate_limit_handling: rateLimitHandlingPrompt,
      incremental_sync: incrementalSyncPrompt,
      error_retry_strategies: errorRetryStrategiesPrompt,
      data_type_handling: dataTypeHandlingPrompt,
      sandbox_production: sandboxProductionPrompt,
      complete_object_reference: completeObjectReferencePrompt,
      troubleshooting_guide: troubleshootingGuidePrompt,
    };

    const builder = promptBuilders[section.id];
    if (!builder) {
      throw new Error(`No prompt builder found for RUD section: ${section.id}`);
    }

    return builder(context);
  }
}
