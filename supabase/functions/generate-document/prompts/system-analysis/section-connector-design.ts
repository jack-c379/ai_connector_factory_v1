// System Analysis - Section 9: Connector Design

import { GenerationContext } from '../../agents/base-agent.ts';

export function connectorDesignPrompt(ctx: GenerationContext): string {
  const { platformName, selectedVersion } = ctx;

  return `## 9. Connector Design

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

Design a comprehensive connector architecture for "${platformName}" (Version: ${selectedVersion}).

Write extremely detailed documentation (800+ words) including:

### 9.1 High-Level Architecture
\`\`\`mermaid
flowchart TB
    subgraph "Connector Application"
        CONFIG["Configuration<br/>Manager"]
        AUTH["Auth Handler<br/>(OAuth/JWT)"]
        RATE["Rate Limiter<br/>& Throttler"]

        subgraph "Extraction Layer"
            REST["REST API<br/>Client"]
            BULK["Bulk API<br/>Client"]
            STREAM["Streaming<br/>Client"]
        end

        subgraph "Processing Layer"
            SCHEMA["Schema<br/>Discovery"]
            XFORM["Data<br/>Transformer"]
            VALID["Data<br/>Validator"]
        end

        STATE["State<br/>Manager"]
        LOAD["Data<br/>Loader"]
    end

    CONFIG --> AUTH
    AUTH --> REST
    AUTH --> BULK
    AUTH --> STREAM
    RATE --> REST
    RATE --> BULK

    REST --> SCHEMA
    BULK --> SCHEMA
    SCHEMA --> XFORM
    XFORM --> VALID
    VALID --> LOAD

    STATE --> REST
    STATE --> BULK
    LOAD --> STATE
\`\`\`

### 9.2 Component Responsibilities
| Component | Responsibility | Key Methods |
|-----------|---------------|-------------|
| Auth Handler | Token management | authenticate(), refresh_token() |
| Rate Limiter | Throttle requests | acquire(), release(), wait() |
| REST Client | Real-time queries | get(), post(), paginate() |
| Bulk Client | Large data exports | create_job(), poll_status(), get_results() |
| Schema Discovery | Field enumeration | describe_object(), list_objects() |
| Data Transformer | Type conversion | transform(), map_fields() |
| State Manager | Track progress | get_state(), save_state() |
| Data Loader | Write to destination | upsert(), append() |

### 9.3 Configuration Schema
\`\`\`json
{
  "connection": {
    "auth_type": "oauth2",
    "client_id": "xxx",
    "client_secret": "xxx",
    "instance_url": "https://xxx.example.com"
  },
  "sync": {
    "mode": "incremental",
    "objects": ["Account", "Contact", "Opportunity"],
    "batch_size": 10000,
    "parallelism": 4
  },
  "destination": {
    "type": "bigquery",
    "project": "my-project",
    "dataset": "platform_raw"
  },
  "advanced": {
    "rate_limit_buffer": 0.8,
    "retry_max_attempts": 5,
    "timeout_seconds": 300
  }
}
\`\`\`

### 9.4 State Schema
\`\`\`json
{
  "sync_id": "uuid",
  "started_at": "{SYNC_START_TIMESTAMP}",
  "objects": {
    "Account": {
      "status": "completed",
      "watermark": "{LAST_SYNC_TIMESTAMP}",
      "records_synced": 15000,
      "cursor": null
    },
    "Contact": {
      "status": "in_progress",
      "watermark": "{PREVIOUS_SYNC_TIMESTAMP}",
      "records_synced": 8500,
      "cursor": "abc123..."
    }
  }
}
\`\`\`
**Note:** Replace timestamp placeholders with actual ISO 8601 timestamps during implementation.

### 9.5 Data Flow Sequence
\`\`\`mermaid
sequenceDiagram
    participant Config
    participant Auth
    participant API
    participant Transform
    participant Dest
    participant State

    Config->>Auth: Load credentials
    Auth->>API: Authenticate
    API-->>Auth: Access token

    loop For each object
        State->>API: Get watermark
        API->>API: Query changed records
        API->>Transform: Raw records
        Transform->>Transform: Apply mappings
        Transform->>Dest: Transformed records
        Dest->>State: Update watermark
    end
\`\`\`

### 9.6 Error Handling Strategy
| Error Category | Handling | Recovery |
|----------------|----------|----------|
| Network timeout | Retry 3x | Exponential backoff |
| Auth failure | Re-authenticate | Token refresh |
| Rate limit | Wait & retry | Use Retry-After |
| Data validation | Skip & log | Manual review |
| Destination error | Retry | Circuit breaker |

### 9.7 Class Diagram - Connector Components
\`\`\`mermaid
classDiagram
    class ConnectorApplication {
        -ConfigurationManager config
        -AuthenticationService auth
        -SyncOrchestrator orchestrator
        +start()
        +stop()
        +getStatus()
    }

    class AuthenticationService {
        -String clientId
        -String clientSecret
        -TokenStore tokenStore
        +authenticate() TokenResponse
        +refreshToken() TokenResponse
        +getAccessToken() String
    }

    class ApiClient {
        <<interface>>
        +get(endpoint) Response
        +post(endpoint, body) Response
        +paginate(endpoint) Iterator
    }

    class RestApiClient {
        -HttpClient httpClient
        -RateLimiter rateLimiter
        +get(endpoint) Response
        +post(endpoint, body) Response
        +paginate(endpoint) Iterator
    }

    ConnectorApplication --> AuthenticationService
    ConnectorApplication --> SyncOrchestrator
    ApiClient <|.. RestApiClient
    RestApiClient --> AuthenticationService
\`\`\`

### 9.8 Monitoring & Observability
| Metric | Type | Description |
|--------|------|-------------|
| records_extracted | Counter | Total records extracted |
| api_requests_total | Counter | Total API calls |
| api_latency_seconds | Histogram | API response time |
| sync_duration_seconds | Gauge | Total sync duration |
| errors_total | Counter | Error count by type |

> **Sources:** Cite the actual ${platformName} API documentation URLs that informed this design`;
}
