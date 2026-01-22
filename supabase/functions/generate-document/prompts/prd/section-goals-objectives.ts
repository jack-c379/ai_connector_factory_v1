// PRD - Section 3: Goals & Objectives

import { GenerationContext } from '../../agents/base-agent.ts';

export function goalsObjectivesPrompt(ctx: GenerationContext): string {
  const { platformName } = ctx;

  return `## 3. Goals & Objectives

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Define goals and objectives for "${platformName}" integration.

Write extremely detailed content (500+ words) including:

### 3.1 Primary Goals
\`\`\`mermaid
mindmap
  root((Project Goals))
    Data Access
      All core objects
      Custom objects
      Historical data
    Automation
      Zero manual work
      Self-healing
      Auto-scaling
    Quality
      99.9% accuracy
      Complete data
      Timely delivery
    Operations
      Easy setup
      Monitoring
      Self-service
\`\`\`

### 3.2 SMART Objectives
| Objective | Specific | Measurable | Target |
|-----------|----------|------------|--------|
| Data Coverage | Extract all standard objects | Object count | 50+ objects |
| Data Freshness | Incremental sync frequency | Time lag | <15 minutes |
| Reliability | Sync success rate | Success % | >99.5% |
| Performance | Throughput | Records/hour | 1M+ records |
| Setup Time | Time to first sync | Hours | <4 hours |

### 3.3 Key Results
| Goal | Key Result | Measurement |
|------|------------|-------------|
| Enable analytics | 100% core objects available | Object audit |
| Automate pipelines | Zero manual interventions | Intervention count |
| Ensure quality | <0.1% data discrepancy | Validation checks |
| Achieve reliability | <1 hour monthly downtime | Uptime monitoring |

### 3.4 Success Metrics
| Metric | Baseline | Target | Timeline |
|--------|----------|--------|----------|
| Objects synced | 0 | 50+ | Month 1 |
| Data freshness | 24h | 15min | Month 1 |
| Automation rate | 0% | 100% | Month 2 |
| User adoption | 0 | 20+ users | Month 3 |`;
}
