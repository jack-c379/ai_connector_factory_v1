// PRD - Section 10: Risks

import { GenerationContext } from '../../agents/base-agent.ts';

export function risksPrompt(ctx: GenerationContext): string {
  const { platformName } = ctx;

  return `## 10. Risks & Mitigation

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Identify risks for "${platformName}" integration.

Write extremely detailed content (500+ words) including:

### 10.1 Risk Matrix
\`\`\`mermaid
quadrantChart
    title Risk Assessment Matrix
    x-axis Low Impact --> High Impact
    y-axis Low Likelihood --> High Likelihood
    quadrant-1 Monitor
    quadrant-2 Critical - Mitigate
    quadrant-3 Accept
    quadrant-4 Contingency Plan

    API Rate Limits: [0.7, 0.8]
    Schema Changes: [0.6, 0.5]
    Auth Complexity: [0.4, 0.3]
    Data Volume: [0.8, 0.6]
    Network Issues: [0.3, 0.4]
\`\`\`

### 10.2 Risk Register
| ID | Risk | Likelihood | Impact | Score | Mitigation |
|----|------|------------|--------|-------|------------|
| R1 | API rate limits exceeded | High | Medium | 6 | Proactive throttling |
| R2 | Schema changes break sync | Medium | High | 6 | Schema versioning |
| R3 | Token expiration issues | Medium | Medium | 4 | Proactive refresh |
| R4 | Large data volumes | Medium | Medium | 4 | Bulk API + batching |
| R5 | Network instability | Low | Medium | 2 | Retry logic |
| R6 | API deprecation | Low | High | 3 | Version monitoring |

### 10.3 Risk Response Plans

#### R1: API Rate Limits
| Aspect | Detail |
|--------|--------|
| Trigger | Approaching 80% of limit |
| Response | Activate throttling |
| Owner | Tech Lead |
| Escalation | If >95%, pause sync |

#### R2: Schema Changes
| Aspect | Detail |
|--------|--------|
| Trigger | Field type mismatch |
| Response | Log warning, use fallback |
| Owner | Backend Engineer |
| Escalation | Manual review if critical |

### 10.4 Contingency Plans
| Scenario | Contingency |
|----------|-------------|
| API unavailable | Queue requests, retry later |
| Credential revoked | Alert admin, pause sync |
| Destination full | Archive old data, alert |
| Memory exhausted | Reduce batch size |

### 10.5 Risk Monitoring
| Risk | Monitoring Method | Frequency |
|------|-------------------|-----------|
| Rate limits | API header tracking | Real-time |
| Schema | Compare checksums | Per sync |
| Auth | Token expiry tracking | Continuous |
| Performance | Metrics dashboard | Real-time |`;
}
