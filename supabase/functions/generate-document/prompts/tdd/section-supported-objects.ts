// TDD - Section 2: Supported Objects
// Enhanced to match Google DTS TDD quality (Klaviyo/HubSpot reference)

import { GenerationContext } from '../../agents/base-agent.ts';

export function supportedObjectsPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName, selectedVersion } = ctx;

  return `## 2. Supported ${platformName} Objects

**REFERENCE FORMAT:** Match Google DTS TDD supported objects section (Klaviyo/HubSpot style).

Based on the documentation for "${platformName}" (Version: ${selectedVersion}), create a COMPLETE listing of ALL available objects/entities.

API Objects Found: ${JSON.stringify(extractedData.apiObjects || [])}
Endpoints: ${JSON.stringify(extractedData.endpoints || [])}

### CRITICAL REQUIREMENTS:

1. **List ALL objects** - Not 5-10 placeholders, but 20-50+ actual ${platformName} objects
2. **Use ACTUAL endpoint paths** from ${platformName} API documentation
3. **Provide specific justifications** for WHY each object is needed for DTS
4. **Document incremental support** with actual field names (updated_at, modified, etc.)

### REQUIRED STRUCTURE:

#### 2.1 Schema Discovery Note

**IMPORTANT:** State whether ${platformName} has a schema/metadata discovery API:

> There is no dedicated REST API that returns the list of available objects or schema metadata for a given ${platformName} account. [OR] ${platformName} provides a metadata/describe API at [endpoint].

Schema approach: [Hardcoded / Dynamic Discovery / Hybrid]

#### 2.2 Core Objects (P0 - Required for Connector)

**These objects are ESSENTIAL for the connector to function. They represent the fundamental data entities that users expect to transfer.**

| Object | API Endpoint | Description | Justification | Incremental Support |
|--------|--------------|-------------|---------------|---------------------|
| [CORE_OBJECT_1] | /v1/[endpoint] | Primary entity records | Core entity for billing/CRM/etc | Yes - via \`created\` timestamp |
| [CORE_OBJECT_2] | /v1/[endpoint] | Transaction records | Essential for financial reporting | Yes - via \`created\` |
| [CORE_OBJECT_3] | /v1/[endpoint] | User/account records | Required for user analytics | Yes - via \`updated\` |

(List 15-20 CORE objects that are essential for ${platformName} connector)

#### 2.3 Optional Objects (P1 - Recommended but not Required)

**These objects unlock additional use cases but are not strictly required for basic functionality.**

| Object | API Endpoint | Description | Use Case | Beneficiaries |
|--------|--------------|-------------|----------|---------------|
| [OPTIONAL_1] | /v1/[endpoint] | [Description] | [Specific use case] | Finance teams, Compliance |
| [OPTIONAL_2] | /v1/[endpoint] | [Description] | [Specific use case] | Marketing, Sales |

(List 10-15 optional objects with clear use cases)

#### 2.4 Complete Supported Objects Table

**MANDATORY:** List ALL objects supported by ${platformName} REST API. This should include 20-50+ objects for a mature platform.

| Object | API Endpoint | Description | Priority | Max Page Size | DateTime Filter Support |
|--------|--------------|-------------|----------|---------------|------------------------|
| [ACTUAL_OBJECT_1] | /api/v1/[actual_endpoint] | [Actual description from API docs] | P0 | [100/200/etc] | Yes (filter=greater-or-equal(updated,"date")) |
| [ACTUAL_OBJECT_2] | /api/v1/[actual_endpoint] | [Actual description] | P1 | [page_size] | No |

**Example format from Klaviyo TDD:**
| Object | Justification |
|--------|---------------|
| CampaignMessages | Messages sent as part of a campaign (email/SMS) |
| CampaignRecipientEstimation | Projected reach and recipient count for campaigns |
| Campaigns | Metadata about campaigns (name, type, status) |
| CampaignsSMS | SMS-specific campaigns and data |
| Events | Tracks all user engagement (clicks, opens, purchases) |
| FlowActions | Individual actions within automation flows |
| FlowMessages | Messages sent in automation flows |
| Flows | High-level automation flows (e.g., welcome series) |
| Lists | Static groups of users manually maintained |
| Metrics | Definitions of engagement triggers (e.g., Viewed Product) |
| Profiles | Core user identities and profile metadata |
| SegmentProfiles | Profiles belonging to dynamic segments |
| Segments | Rule-based segments used for targeting |
| Templates | Template metadata used in messages |

**Your table MUST include 20+ objects specific to ${platformName}.**

#### 2.3 Objects by Category

Organize objects by ${platformName} module/hub:

##### Core CRM Objects
| Object | Table/View | API Version | Notes |
|--------|-----------|-------------|-------|
| Contacts | Table | v3 | Primary contact records |
| Companies | Table | v3 | Organization records |
| Deals | Table | v3 | Sales pipeline opportunities |
| [Add all CRM objects...] |

##### Marketing Objects
| Object | Table/View | API Version | Notes |
|--------|-----------|-------------|-------|
| Campaigns | Table | v3 | Marketing campaigns |
| EmailEvents | Table | v1 | Email engagement events |
| [Add all marketing objects...] |

##### Sales Objects
[Add category...]

##### Service Objects
[Add category...]

##### Analytics/Reports
[Add category...]

#### 2.4 Competitor Object Coverage Comparison

**Research actual competitor support for ${platformName}:**

| Object | DTS (Ours) | Fivetran | Airbyte | CData | Notes |
|--------|------------|----------|---------|-------|-------|
| Contacts | Yes | Yes | Yes | Yes | Universal support |
| Companies | Yes | Yes | Yes | Yes | |
| Deals | Yes | Yes | Yes | Yes | |
| [ACTUAL_OBJECT_4] | Yes | Yes | Partial | No | We have advantage |
| [ACTUAL_OBJECT_5] | Yes | No | No | No | Unique to our connector |

**Competitive Analysis:**
- Objects we support that Fivetran doesn't: [List]
- Objects we support that Airbyte doesn't: [List]
- Objects competitors support that we don't (roadmap): [List]

#### 2.5 Object Relationships (ERD)

\`\`\`mermaid
erDiagram
    CONTACT ||--o{ ACTIVITY : "logs"
    CONTACT }o--|| COMPANY : "belongs to"
    COMPANY ||--o{ DEAL : "has"
    DEAL }o--|| PIPELINE : "in"
    PIPELINE ||--o{ STAGE : "has"
    DEAL ||--o{ LINE_ITEM : "contains"
    PRODUCT ||--o{ LINE_ITEM : "referenced by"

    CONTACT {
        string id PK
        string company_id FK
        string email
        string first_name
        string last_name
        string lifecycle_stage
        datetime created_at
        datetime updated_at
    }

    COMPANY {
        string id PK
        string name
        string domain
        string industry
        datetime created_at
        datetime updated_at
    }

    DEAL {
        string id PK
        string company_id FK
        string pipeline_id FK
        string stage_id FK
        decimal amount
        date close_date
        datetime created_at
        datetime updated_at
    }
\`\`\`

#### 2.6 Incremental Sync Support by Object

| Object | Sync Field | Filter Syntax | Example | Notes |
|--------|------------|---------------|---------|-------|
| Profiles | updated | filter=greater-or-equal(updated,"YYYY-MM-DD") | filter=greater-or-equal(updated,"2024-04-01") | Cursor-based |
| Events | timestamp | filter=greater-or-equal(timestamp,"YYYY-MM-DD") | | Append-only |
| Campaigns | updated | filter=greater-or-equal(updated,"YYYY-MM-DD") | | |
| [Object without incremental] | N/A | N/A | | Full refresh required |

#### 2.7 Schema Discovery Strategy

| Method | Supported | Implementation |
|--------|-----------|----------------|
| Describe API | [Yes/No] | GET /api/v1/describe/{object} |
| Metadata API | [Yes/No] | GET /api/v1/metadata |
| Sample Query | Yes | Fetch 1 record, infer schema |
| Hardcoded Schema | Yes | Fallback for all objects |

**Recommendation:** [State which approach is recommended for ${platformName} and why]

#### 2.8 Custom Objects Support

| Capability | ${platformName} Support | Implementation Notes |
|------------|------------------------|---------------------|
| Custom objects exist | [Yes/No] | ${platformName} allows custom object creation |
| API access to custom objects | [Yes/No] | Endpoint: /api/v1/custom_objects |
| Schema discovery | [Yes/No] | Can dynamically discover custom object schemas |
| Relationships | [Yes/No] | Custom objects can reference standard objects |

> **Sources:** Cite actual documentation URLs:
> - ${platformName} API Reference: (insert actual API docs URL)
> - Fivetran ${platformName} connector docs (if available)
> - Airbyte ${platformName} connector docs (if available)`;
}
