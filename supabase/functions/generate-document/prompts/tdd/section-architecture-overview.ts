// TDD - Section 11: Architecture Overview
// Deployment topology and DTS platform integration

import { GenerationContext } from '../../agents/base-agent.ts';

export function architectureOverviewPrompt(ctx: GenerationContext): string {
  const { platformName } = ctx;

  return `## 11. Architecture Overview

**REFERENCE FORMAT:** Match Google DTS TDD format (HubSpot/Klaviyo reference).

Document the complete connector architecture for "${platformName}" integration with DTS platform.

Write extremely detailed content (700+ words) including:

### 11.1 Deployment Topology

\`\`\`mermaid
flowchart TB
    subgraph "Customer Environment"
        USER[DTS User]
        CONSOLE[Cloud Console]
    end

    subgraph "Google Cloud Platform"
        subgraph "DTS Control Plane"
            API[DTS API]
            SCHED[Scheduler]
            CONFIG[Config Store]
        end

        subgraph "DTS Data Plane"
            WORKER[Sync Worker]
            CDATA[CData Driver]
            JDBC[JdbcConnector]
        end

        subgraph "Data Services"
            BQ[BigQuery]
            SM[Secret Manager]
            MON[Cloud Monitoring]
            LOG[Cloud Logging]
        end
    end

    subgraph "${platformName}"
        PLAT_API[${platformName} API]
        PLAT_AUTH[Auth Server]
    end

    USER --> CONSOLE
    CONSOLE --> API
    API --> CONFIG
    SCHED --> WORKER

    WORKER --> CDATA
    CDATA --> JDBC
    JDBC --> PLAT_API
    JDBC --> PLAT_AUTH

    WORKER --> BQ
    WORKER --> SM
    WORKER --> MON
    WORKER --> LOG
\`\`\`

### 11.2 Component Architecture

| Component | Responsibility | Technology | Scaling |
|-----------|---------------|------------|---------|
| DTS API | Job management, config | Cloud Run | Horizontal |
| Scheduler | Job orchestration | Cloud Scheduler | N/A |
| Sync Worker | Data extraction | Cloud Run Jobs | Vertical per job |
| CData Driver | API abstraction | CData SDK | Per worker |
| JdbcConnector | Connector framework | DTS SDK | Per worker |

### 11.3 Integration with DTS Platform

#### 11.3.1 JdbcConnector Module Integration

\`\`\`mermaid
classDiagram
    class JdbcConnector {
        <<abstract>>
        +connect()
        +disconnect()
        +fetchSchema()
        +readData()
    }

    class ${platformName}Connector {
        -CDataDriver driver
        -AuthManager auth
        +connect()
        +disconnect()
        +fetchSchema()
        +readData()
    }

    class CDataDriver {
        +executeQuery()
        +getMetadata()
        +handlePagination()
    }

    class AuthManager {
        +authenticate()
        +refreshToken()
        +getHeaders()
    }

    JdbcConnector <|-- ${platformName}Connector
    ${platformName}Connector --> CDataDriver
    ${platformName}Connector --> AuthManager
\`\`\`

#### 11.3.2 CData Driver Configuration

| Setting | Value | Description |
|---------|-------|-------------|
| Driver Class | cdata.jdbc.${platformName.toLowerCase()}.${platformName}Driver | JDBC driver class |
| Connection URL | jdbc:${platformName.toLowerCase()}:// | Base connection URL |
| Auth Type | OAuth / APIKey | Authentication method |
| Schema | Specifies schema mapping | Table namespace |

### 11.4 Data Flow Architecture

\`\`\`mermaid
sequenceDiagram
    participant DTS as DTS Orchestrator
    participant Worker as Sync Worker
    participant CData as CData Driver
    participant API as ${platformName} API
    participant BQ as BigQuery

    DTS->>Worker: Start sync job
    Worker->>CData: Initialize driver
    CData->>API: Authenticate
    API-->>CData: Access token

    loop For each table
        Worker->>CData: Execute query
        CData->>API: Fetch page
        API-->>CData: Data + cursor
        CData-->>Worker: Result set
        Worker->>BQ: Stream insert
    end

    Worker->>DTS: Job complete
\`\`\`

### 11.5 State Management Architecture

| State Type | Storage | Persistence | Recovery |
|------------|---------|-------------|----------|
| Job State | DTS metadata | Per job | Automatic |
| Watermark | Job state | Per table | Resume from watermark |
| Cursor | Memory | Per page | Retry from cursor |
| Schema Cache | Config store | Per sync | Refresh on error |

### 11.6 Error Handling Architecture

\`\`\`mermaid
flowchart TD
    A[Error Occurs] --> B{Error Type}

    B -->|Transient| C[Retry Logic]
    B -->|Auth| D[Token Refresh]
    B -->|Permanent| E[Fail Record]
    B -->|Fatal| F[Fail Job]

    C --> G{Retry Count}
    G -->|< Max| H[Exponential Backoff]
    G -->|>= Max| E

    H --> I[Retry Operation]
    D --> J[Get New Token]
    J --> I

    E --> K[Log Error]
    K --> L[Continue Next Record]

    F --> M[Update Job Status]
    M --> N[Alert]
\`\`\`

### 11.7 Security Architecture

| Layer | Control | Implementation |
|-------|---------|----------------|
| Network | VPC-SC | Service perimeter |
| Authentication | OAuth 2.0 / API Key | Secret Manager |
| Authorization | IAM | DTS service account |
| Data | Encryption at rest | Customer-managed keys |
| Transit | TLS 1.3 | Enforced |
| Audit | Cloud Audit Logs | All operations logged |

### 11.8 Monitoring Architecture

| Metric | Source | Alert Threshold |
|--------|--------|-----------------|
| Sync success rate | DTS metrics | < 99% |
| API latency | Cloud Monitoring | > 5s p99 |
| Error rate | Cloud Logging | > 1% |
| Data freshness | Custom metric | > 1 hour |
| Rate limit usage | API headers | > 80% |

### 11.9 Scalability Considerations

| Dimension | Approach | Limit |
|-----------|----------|-------|
| Tables | Parallel execution | 10 concurrent |
| Records | Streaming inserts | 100K rows/sec |
| Data volume | Pagination | No limit |
| History | Incremental sync | API retention limits |

> **Sources:** Cite DTS platform documentation and ${platformName} API architecture documentation`;
}
