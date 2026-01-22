// System Analysis - Section 4: API Objects

import { GenerationContext } from '../../agents/base-agent.ts';

export function apiObjectsPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName, selectedVersion } = ctx;

  return `Document all API objects and entities for "${platformName}" (Version: ${selectedVersion}).

API Objects Found: ${JSON.stringify(extractedData.apiObjects || [])}
Endpoints: ${JSON.stringify(extractedData.endpoints || [])}
Technical Details: ${JSON.stringify(extractedData.technicalDetails || {}, null, 2)}

Write extremely detailed documentation (1000+ words) including:

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

### 4.1 Core Objects Reference

**MANDATORY:** List ALL ${platformName} API objects (minimum 20 core objects, target 20-50+ for mature platforms).

| Object Name | Endpoint | Methods | Description | Key Fields |
|-------------|----------|---------|-------------|------------|
(List 20-50+ objects - this must be comprehensive for Google DTS quality)

### 4.2 Entity Relationship Diagram
IMPORTANT: Create a platform-specific ER diagram using the actual objects from ${platformName}.
Use the API objects discovered: ${JSON.stringify(extractedData.apiObjects || []).substring(0, 200)}
Include primary keys, foreign keys, and key fields for each entity.

\`\`\`mermaid
erDiagram
    %% Customize these entities based on actual ${platformName} objects
    ACCOUNT ||--o{ CONTACT : "has many"
    ACCOUNT ||--o{ OPPORTUNITY : "has many"
    ACCOUNT ||--o{ ACTIVITY : "tracks"
    CONTACT ||--o{ ACTIVITY : "logs"
    OPPORTUNITY ||--o{ LINE_ITEM : "contains"
    USER ||--o{ ACTIVITY : "creates"
    USER ||--o{ OPPORTUNITY : "owns"

    ACCOUNT {
        string id PK "Unique identifier"
        string name "Account name"
        string industry "Industry classification"
        string type "Account type"
        datetime created_at "Creation timestamp"
        datetime updated_at "Last modified (watermark)"
        boolean is_deleted "Soft delete flag"
    }
    CONTACT {
        string id PK "Unique identifier"
        string account_id FK "Parent account"
        string email "Email address"
        string first_name "First name"
        string last_name "Last name"
        datetime created_at "Creation timestamp"
        datetime updated_at "Last modified"
    }
    OPPORTUNITY {
        string id PK "Unique identifier"
        string account_id FK "Parent account"
        string owner_id FK "Assigned user"
        decimal amount "Deal value"
        string stage "Pipeline stage"
        date close_date "Expected close"
        datetime updated_at "Last modified"
    }
    USER {
        string id PK "Unique identifier"
        string email "User email"
        string role "User role"
        boolean is_active "Active status"
    }
\`\`\`

### 4.3 Object Categories
| Category | Objects | Sync Strategy |
|----------|---------|---------------|
| Core Business | Accounts, Contacts, Leads | Incremental |
| Transactional | Orders, Invoices | Incremental |
| Reference | Products, Categories | Full Refresh |
| Activity | Events, Tasks, Notes | Incremental |
| System | Users, Roles | Full Refresh |

### 4.4 Standard Fields (Common to All Objects)
| Field | Type | Description |
|-------|------|-------------|
| id | string | Unique identifier |
| created_at | datetime | Record creation timestamp |
| updated_at | datetime | Last modification timestamp |
| deleted | boolean | Soft delete flag |

### 4.5 Object-Specific Details
For each major object, document:
- All available fields with types
- Required vs optional fields
- Field validation rules
- Relationships to other objects

### 4.6 Custom Objects Support
- Can the platform support custom objects?
- How are custom fields discovered?
- Schema evolution handling

Be comprehensive - list every object you can identify from the documentation.

> **Sources:** Cite the actual ${platformName} API objects documentation URLs you referenced`;
}
