// System Analysis - Section 8: Sync Strategies

import { GenerationContext } from '../../agents/base-agent.ts';

export function syncStrategiesPrompt(ctx: GenerationContext): string {
  const { platformName, selectedVersion } = ctx;

  return `## 8. Sync Strategies

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

Document sync strategies for "${platformName}" (Version: ${selectedVersion}) connector development.

Write extremely detailed documentation (800+ words) including:

### 8.1 Sync Strategy Overview
\`\`\`mermaid
flowchart TD
    A[Sync Job Start] --> B{First Run?}
    B -->|Yes| C[Full Refresh]
    B -->|No| D{Incremental Supported?}
    D -->|Yes| E[Incremental Sync]
    D -->|No| C

    C --> F[Extract All Records]
    E --> G[Get Last Watermark]
    G --> H[Query Changed Records]

    F --> I[Transform Data]
    H --> I
    I --> J[Load to Destination]
    J --> K[Update Watermark]
    K --> L[Sync Complete]
\`\`\`

### 8.2 Sync Strategy by Object
| Object | Strategy | Change Detection Field | Delete Detection | Frequency |
|--------|----------|----------------------|------------------|-----------|
| Accounts | Incremental | updated_at | is_deleted flag | Every 15 min |
| Contacts | Incremental | modified_date | Soft delete query | Every 15 min |
| Products | Full Refresh | N/A | N/A | Daily |
| Activities | Append Only | created_at | N/A | Every 5 min |
| Users | Full Refresh | N/A | N/A | Daily |

### 8.3 Incremental Sync Specification
> **Note:** Detailed Java implementation code for incremental sync is provided in the Technical Design Document (TDD) Section 8.
> This section focuses on documenting the sync specifications and requirements.

**Incremental Sync Requirements:**
- Watermark field selection (updated_at, modified_date, etc.)
- Query filter format for changed records
- Sort order for consistent pagination
- Progressive watermark update strategy
- State persistence for resume capability

### 8.4 Watermark Fields by Object
| Object | Primary Watermark | Secondary Watermark | Timezone |
|--------|-------------------|---------------------|----------|
| All standard | updated_at | created_at | UTC |
| Custom objects | SystemModstamp | LastModifiedDate | UTC |
| Activities | activity_date | created_at | UTC |

### 8.5 Delete Detection Strategies
\`\`\`mermaid
flowchart LR
    A[Delete Detection] --> B{Method}
    B -->|Soft Delete Flag| C[Query is_deleted=true]
    B -->|Deleted Items API| D[Call /deleted endpoint]
    B -->|Full Compare| E[Compare ID sets]

    C --> F[Mark as Deleted]
    D --> F
    E --> G[Identify Missing IDs]
    G --> F
\`\`\`

### 8.6 State Management
| State Element | Purpose | Storage Location |
|---------------|---------|------------------|
| Last watermark | Track sync progress | State store |
| Page cursor | Resume pagination | Memory/State |
| Record count | Progress tracking | Logs |
| Error state | Failure recovery | State store |

### 8.7 Sync Failure Recovery
| Failure Point | Recovery Strategy |
|---------------|-------------------|
| Mid-page | Resume from cursor |
| After transform | Reprocess from watermark |
| During load | Retry or resume |
| State corruption | Full refresh required |

### 8.8 Sync Lifecycle State Diagram
\`\`\`mermaid
stateDiagram-v2
    [*] --> Idle: Connector Initialized

    Idle --> Authenticating: Start Sync
    Authenticating --> Authenticated: Token Valid
    Authenticating --> AuthFailed: Token Invalid
    AuthFailed --> Authenticating: Retry Auth
    AuthFailed --> [*]: Max Retries

    Authenticated --> DiscoveringSchema: Begin Discovery
    DiscoveringSchema --> SchemaReady: Schema Loaded
    DiscoveringSchema --> SchemaError: Discovery Failed

    SchemaReady --> Extracting: Start Extraction
    Extracting --> Transforming: Records Fetched
    Extracting --> RateLimited: 429 Response
    RateLimited --> Extracting: After Backoff

    Transforming --> Loading: Transform Complete
    Transforming --> TransformError: Transform Failed

    Loading --> Checkpointing: Load Complete
    Loading --> LoadError: Load Failed

    Checkpointing --> Extracting: More Pages
    Checkpointing --> NextObject: Object Complete
    NextObject --> Extracting: More Objects
    NextObject --> Completed: All Objects Done

    Completed --> Idle: Reset for Next Run
    Completed --> [*]: Shutdown

    TransformError --> Extracting: Skip & Continue
    LoadError --> Loading: Retry Load
    SchemaError --> [*]: Fatal Error
\`\`\`

> **Sources:** Cite the actual ${platformName} sync/change detection documentation URLs you referenced`;
}
