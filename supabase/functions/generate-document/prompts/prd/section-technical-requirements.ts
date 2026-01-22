// PRD - Section 6: Technical Requirements

import { GenerationContext } from '../../agents/base-agent.ts';

export function technicalRequirementsPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName } = ctx;

  return `## 6. Technical Requirements

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Define technical requirements for "${platformName}" integration.

Technical Details: ${JSON.stringify(extractedData.technicalDetails || {}, null, 2)}

Write extremely detailed content (700+ words) including:

### 6.1 System Architecture
\`\`\`mermaid
flowchart TB
    subgraph "Source"
        SF["${platformName}"]
    end

    subgraph "Connector Service"
        API["API Gateway"]
        AUTH["Auth Service"]
        EXTRACT["Extraction<br/>Workers"]
        TRANSFORM["Transform<br/>Service"]
        STATE["State Store<br/>(Redis)"]
        QUEUE["Job Queue<br/>(RabbitMQ)"]
    end

    subgraph "Destination"
        BQ["BigQuery"]
        SF2["Snowflake"]
        S3["S3/GCS"]
    end

    subgraph "Operations"
        MON["Monitoring<br/>(Prometheus)"]
        LOG["Logging<br/>(ELK)"]
        ALERT["Alerting<br/>(PagerDuty)"]
    end

    SF --> API
    API --> AUTH
    AUTH --> EXTRACT
    EXTRACT --> TRANSFORM
    TRANSFORM --> BQ
    TRANSFORM --> SF2
    TRANSFORM --> S3

    EXTRACT --> STATE
    EXTRACT --> QUEUE

    EXTRACT --> MON
    EXTRACT --> LOG
    MON --> ALERT
\`\`\`

### 6.2 Non-Functional Requirements
| Category | Requirement | Target |
|----------|-------------|--------|
| Performance | Throughput | 1M records/hour |
| Performance | Latency | <100ms API response |
| Scalability | Concurrent syncs | 100+ |
| Availability | Uptime | 99.9% |
| Reliability | Data accuracy | 99.99% |
| Security | Encryption | TLS 1.3, AES-256 |

### 6.3 Technology Stack
| Component | Technology | Rationale |
|-----------|------------|-----------|
| Runtime | Python 3.11 | Ecosystem, performance |
| API Framework | FastAPI | Async, OpenAPI |
| Queue | RabbitMQ | Reliability, scaling |
| State Store | Redis | Speed, persistence |
| Monitoring | Prometheus | Industry standard |
| Logging | ELK Stack | Searchability |
| Container | Docker/K8s | Portability |

### 6.4 API Integration Requirements
| Aspect | Requirement |
|--------|-------------|
| Protocol | HTTPS only |
| Auth | OAuth 2.0 + JWT |
| Format | JSON |
| Pagination | Cursor-based |
| Rate Limiting | Proactive throttling |

### 6.5 Infrastructure Requirements
| Resource | Specification | Quantity |
|----------|--------------|----------|
| Compute | 4 vCPU, 8GB RAM | 4 instances |
| Storage | SSD, 100GB | Per instance |
| Network | 1Gbps | Dedicated |
| Database | PostgreSQL | 1 cluster |
| Cache | Redis | 3-node cluster |`;
}
