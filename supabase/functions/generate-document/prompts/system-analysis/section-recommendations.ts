// System Analysis - Section 10: Recommendations

import { GenerationContext } from '../../agents/base-agent.ts';

export function recommendationsPrompt(ctx: GenerationContext): string {
  const { platformName, selectedVersion } = ctx;

  return `Provide comprehensive implementation recommendations for "${platformName}" (Version: ${selectedVersion}) connector.

Write extremely detailed documentation (700+ words) including:

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

### 10.1 Implementation Roadmap
\`\`\`mermaid
gantt
    title Connector Development Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 1
    Authentication Setup    :p1, after project_start, 5d
    API Client Development  :p2, after p1, 5d
    section Phase 2
    Core Objects Extract    :p3, after p2, 7d
    Data Transformation     :p4, after p3, 5d
    section Phase 3
    Incremental Sync        :p5, after p4, 7d
    Delete Detection        :p6, after p5, 3d
    section Phase 4
    Testing & QA            :p7, after p6, 7d
    Documentation           :p8, after p7, 3d
    section Phase 5
    Production Deploy       :p9, after p8, 5d
\`\`\`

### 10.2 Priority Object Matrix
| Priority | Objects | Rationale | Complexity |
|----------|---------|-----------|------------|
| P0 (Critical) | Accounts, Contacts | Core business entities | Low |
| P1 (High) | Opportunities, Leads | Revenue tracking | Medium |
| P2 (Medium) | Activities, Tasks | User engagement | Medium |
| P3 (Low) | Custom Objects | Customer-specific | High |

### 10.3 Technical Recommendations
| Area | Recommendation | Priority |
|------|---------------|----------|
| Authentication | Use JWT Bearer for server-to-server | High |
| Bulk Data | Use Bulk API for >2000 records | High |
| Rate Limits | Implement proactive throttling | High |
| Error Handling | Exponential backoff with jitter | High |
| State Management | Persistent state store (Redis/DB) | Medium |
| Monitoring | Prometheus metrics + Grafana | Medium |
| Testing | 80% code coverage target | Medium |

### 10.4 Risk Assessment
| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| API rate limits | High | Medium | Implement throttling |
| Schema changes | Medium | High | Schema versioning |
| Token expiration | High | Low | Proactive refresh |
| Large data volumes | Medium | Medium | Bulk API + batching |
| Network instability | Low | Medium | Retry logic |

### 10.5 Testing Strategy
\`\`\`mermaid
flowchart TD
    A[Unit Tests] --> B[Integration Tests]
    B --> C[End-to-End Tests]
    C --> D[Performance Tests]
    D --> E[Security Tests]

    subgraph "Unit Tests"
        U1[Auth Handler]
        U2[Data Transformer]
        U3[Rate Limiter]
    end

    subgraph "Integration Tests"
        I1[API Client]
        I2[State Manager]
        I3[Data Loader]
    end

    subgraph "E2E Tests"
        E1[Full Sync Flow]
        E2[Incremental Sync]
        E3[Error Recovery]
    end
\`\`\`

### 10.6 Documentation Requirements
| Document | Audience | Content |
|----------|----------|---------|
| API Reference | Developers | Endpoints, params, responses |
| Setup Guide | DevOps | Installation, configuration |
| User Manual | End Users | Usage, troubleshooting |
| Runbook | Operations | Monitoring, incident response |

### 10.7 Success Metrics
| Metric | Target | Measurement |
|--------|--------|-------------|
| Data freshness | < 15 minutes | Time since last sync |
| Sync success rate | > 99.5% | Successful syncs / total |
| Data accuracy | > 99.9% | Validated records / total |
| API efficiency | < 50% quota | Daily API usage |

### 10.8 Next Steps
1. **Week 1**: Set up development environment, implement auth
2. **Week 2**: Build REST client, implement core objects
3. **Week 3**: Add Bulk API support, implement incremental sync
4. **Week 4**: Testing, documentation, and deployment prep
5. **Week 5**: Production deployment and monitoring setup

> **Sources:** Cite the actual ${platformName} documentation URLs that informed these recommendations`;
}
