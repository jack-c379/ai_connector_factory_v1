// TDD Agent - Technical Design Document generator
// Enhanced to match Google DTS TDD quality (HubSpot/Klaviyo reference)

import { BaseAgent, AgentSection, GenerationContext } from './base-agent.ts';
import { LlmService } from '../services/llm-service.ts';
import { ProgressService } from '../services/progress-service.ts';
import { QualityService } from '../services/quality-service.ts';
import { PromptConfigService } from '../services/prompt-config-service.ts';

// Import section prompts
import { authenticationPrompt } from '../prompts/tdd/section-authentication.ts';
import { supportedObjectsPrompt } from '../prompts/tdd/section-supported-objects.ts';
import { fetchingMethodsPrompt } from '../prompts/tdd/section-fetching-methods.ts';
import { dataTypeMappingPrompt } from '../prompts/tdd/section-data-type-mapping.ts';
import { rateLimitsPrompt } from '../prompts/tdd/section-rate-limits.ts';
import { errorHandlingPrompt } from '../prompts/tdd/section-error-handling.ts';
import { batchingStrategiesPrompt } from '../prompts/tdd/section-batching-strategies.ts';
import { implementationApproachPrompt } from '../prompts/tdd/section-implementation-approach.ts';
// Critical sections for DTS quality
import { partitioningStrategyPrompt } from '../prompts/tdd/section-partitioning-strategy.ts';
import { openQuestionsPrompt } from '../prompts/tdd/section-open-questions.ts';
// NEW: Architecture and DDL sections (Google DTS standard)
import { architectureOverviewPrompt } from '../prompts/tdd/section-architecture-overview.ts';
import { tddAssumptionsDependenciesPrompt } from '../prompts/tdd/section-assumptions-dependencies.ts';
import { ddlHandlingPrompt } from '../prompts/tdd/section-ddl-handling.ts';

export class TddAgent extends BaseAgent {
  protected agentType = 'tdd' as const;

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
    return 'Technical Design Document';
  }

  getSections(): AgentSection[] {
    return [
      { id: 'authentication', title: '1. Authentication Mechanisms', order: 1, required: true },
      { id: 'supported_objects', title: '2. Supported Objects & Entities', order: 2, required: true },
      { id: 'fetching_methods', title: '3. Data Fetching Methods', order: 3, required: true },
      { id: 'data_type_mapping', title: '4. Data Type Mappings', order: 4, required: true },
      { id: 'rate_limits', title: '5. API Rate Limits & Pagination', order: 5, required: true },
      { id: 'error_handling', title: '6. Error Handling & Resolution', order: 6, required: true },
      { id: 'batching_strategies', title: '7. Batching Strategies', order: 7, required: true },
      { id: 'implementation_approach', title: '8. Implementation Approach', order: 8, required: true },
      { id: 'partitioning_strategy', title: '9. Partitioning Strategy', order: 9, required: true },
      { id: 'open_questions', title: '10. Open Questions & Recommendations', order: 10, required: true },
      // NEW: Architecture and DDL sections (Google DTS standard)
      { id: 'architecture_overview', title: '11. Architecture Overview', order: 11, required: true },
      { id: 'tdd_assumptions_dependencies', title: '12. Technical Assumptions & Dependencies', order: 12, required: true },
      { id: 'ddl_handling', title: '13. DDL Handling (Schema Evolution)', order: 13, required: true },
    ];
  }

  buildSectionPrompt(section: AgentSection, context: GenerationContext): string {
    const promptBuilders: Record<string, (ctx: GenerationContext) => string> = {
      authentication: authenticationPrompt,
      supported_objects: supportedObjectsPrompt,
      fetching_methods: fetchingMethodsPrompt,
      data_type_mapping: dataTypeMappingPrompt,
      rate_limits: rateLimitsPrompt,
      error_handling: errorHandlingPrompt,
      batching_strategies: batchingStrategiesPrompt,
      implementation_approach: implementationApproachPrompt,
      partitioning_strategy: partitioningStrategyPrompt,
      open_questions: openQuestionsPrompt,
      // NEW: Architecture and DDL sections
      architecture_overview: architectureOverviewPrompt,
      tdd_assumptions_dependencies: tddAssumptionsDependenciesPrompt,
      ddl_handling: ddlHandlingPrompt,
    };

    const builder = promptBuilders[section.id];
    if (!builder) {
      throw new Error(`No prompt builder found for section: ${section.id}`);
    }

    return builder(context);
  }
}
