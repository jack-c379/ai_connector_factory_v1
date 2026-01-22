// PRD - Section 9: Timeline

import { GenerationContext } from '../../agents/base-agent.ts';

export function timelinePrompt(ctx: GenerationContext): string {
  const { platformName } = ctx;

  return `Create project timeline for "${platformName}" integration.

Write extremely detailed content (500+ words) including:

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

### 9.1 Project Timeline
\`\`\`mermaid
gantt
    title ${platformName} Connector Development
    dateFormat  YYYY-MM-DD

    section Discovery
    Requirements Analysis    :d1, after project_start, 5d
    Technical Design         :d2, after d1, 5d

    section Phase 1 - Core
    Authentication          :p1a, after d2, 5d
    REST API Client         :p1b, after p1a, 7d
    Core Objects            :p1c, after p1b, 7d

    section Phase 2 - Sync
    Incremental Sync        :p2a, after p1c, 7d
    Delete Detection        :p2b, after p2a, 5d
    State Management        :p2c, after p2b, 5d

    section Phase 3 - Production
    Testing                 :p3a, after p2c, 7d
    Documentation           :p3b, after p3a, 3d
    Deployment              :p3c, after p3b, 5d

    section Phase 4 - Optimization
    Performance Tuning      :p4a, after p3c, 5d
    Monitoring Setup        :p4b, after p4a, 3d
\`\`\`

### 9.2 Milestone Definitions
| Milestone | Date | Deliverables | Success Criteria |
|-----------|------|--------------|------------------|
| M1: Design Complete | Week 2 | Technical design doc | Approved by arch review |
| M2: Auth Working | Week 4 | OAuth implementation | Successful token exchange |
| M3: Core Extraction | Week 6 | 10 objects syncing | Data in warehouse |
| M4: Incremental | Week 8 | Incremental sync | Only changes extracted |
| M5: Production | Week 10 | Full deployment | 99% uptime for 1 week |

### 9.3 Dependencies & Risks
| Dependency | Risk Level | Mitigation |
|------------|------------|------------|
| API access | Medium | Early sandbox setup |
| Team availability | Low | Resource planning |
| Infrastructure | Low | Use existing platform |
| Third-party APIs | Medium | Implement fallbacks |

### 9.4 Resource Allocation
| Role | Allocation | Phase |
|------|------------|-------|
| Tech Lead | 100% | All phases |
| Backend Engineer | 100% | Phases 1-3 |
| DevOps Engineer | 50% | Phases 3-4 |
| QA Engineer | 50% | Phase 3 |`;
}
