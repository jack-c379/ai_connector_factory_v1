// PRD - Section 4: User Stories & Critical User Journeys
// Enhanced to match Google DTS PRD format (HubSpot/Klaviyo reference)

import { GenerationContext } from '../../agents/base-agent.ts';

export function userStoriesPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName } = ctx;

  return `## 4. Critical User Journeys

**REFERENCE FORMAT:** Match Google DTS PRD user journey format exactly (HubSpot/Klaviyo style).

Key Features: ${JSON.stringify(extractedData.keyFeatures || [])}
Use Cases: ${JSON.stringify(extractedData.useCases || [])}

### REQUIRED STRUCTURE:

#### 4.1 Primary User Journey Statement
Write the overarching user journey statement:
> "As a [marketing/data] analyst, I want to seamlessly transfer and analyze my ${platformName} data in BigQuery to gain actionable insights and optimize [marketing/business] strategies."

#### 4.2 Key Personas
| Persona | Description | Link to Full Description |
|---------|-------------|-------------------------|
| (Marketing) Data Analyst | Primary user analyzing ${platformName} data | Standard DTS persona |
| Data Engineer | Builds and maintains data pipelines | Standard DTS persona |
| Platform Admin | Manages connector configuration | Standard DTS persona |

> **Reference:** Standard DTS persona definitions apply.

#### 4.3 Critical User Journeys by Phase

**IMPORTANT:** Use EXACT format from reference docs with Priority (P0/P1) tags.

##### Discovery Phase
| Priority | Persona | User Journey |
|----------|---------|--------------|
| P0 | Data Analyst | I would like to be able to discover the connector ("${platformName}") in the following ways, so that I can connect & configure the data source: • In the "Add Data" list of connectors • In the dropdown for the DTS "Create Transfer" |

##### Connect/Auth Phase
| Priority | Persona | User Journey |
|----------|---------|--------------|
| P0 | Data Analyst | I would like to configure my ${platformName} credentials (API key or OAuth) so that they can be used to authenticate to the API |
| P1 | Admin | I would like to manage credentials securely with encryption at rest and rotation support |

##### Configuration Phase
| Priority | Persona | User Journey |
|----------|---------|--------------|
| P0 | Data Analyst | I would like to be able to retrieve all the objects (tables/endpoints) from ${platformName} (Core Objects, Marketing, Sales, Service modules) associated with my account so that I can analyze ${platformName} data in BQ. Data mapping should be done automatically. |
| P1 | Data Analyst | I would like to be able to retrieve data incrementally for all ${platformName} objects, so that I can optimize my data processing. After initial historical sync, subsequent syncs should automatically be incremental but I would like to have an option to force full re-sync. |
| P1 | Data Analyst | I would like to be able to preview/sample the schema and sample a set (≤ 10) of rows of data for the ${platformName} objects so that I can confirm that I am selecting the right data. |
| P0 | Data Analyst | I would like to configure the frequency of transfers (for the selected objects) with a minimum of 24 hours (and aligned with other DTS connectors), so that I can automate data ingestion. API rate limits should be handled automatically. |
| P0 | Data Analyst | I would like to be able to trigger a manual transfer of data (for the selected objects), so that I can pull in data on-demand. |
| P0 | Data Analyst | I would like to be able to specify an existing or a new BigQuery dataset, so that I can manage where the ${platformName} data gets loaded into. |
| P0 | Data Analyst | I would like to understand the mapping between ${platformName} schema and BigQuery schema, so that I can understand how data maps from ${platformName} to BigQuery (primarily via documentation). |
| P0 | Data Analyst | I need the ability to monitor the job run metrics in cloud monitoring, with detailed logs, error handling, alerting mechanisms, and a dashboard showing job status and history, integrated with Google Cloud monitoring tools and custom alerts. |
| P1 | Data Analyst | If a column is deleted/renamed during the incremental load I would like DTS to backfill values of the column to NULL for all the rows and add renamed columns as new columns, backfilling historical rows for the new column. For any other DDL changes, the incremental load must be paused and error with an appropriate error message, requiring manual rectification. |

#### 4.4 Entity Relationship Diagrams (ERDs)
**CRITICAL:** Reference competitor ERDs for schema design guidance.

The connector schema, including key relationships, should follow these examples. Where inconsistencies exist, favor Fivetran over Airbyte and apply your own judgment. The goal is to accurately reflect the source system in a way that is easy for analysts to use (e.g., minimize joins between tables likely to be used together).

| Source | ERD Link | Notes |
|--------|----------|-------|
| Fivetran | (Search for Fivetran's ${platformName} connector ERD documentation) | Primary reference |
| Airbyte | (Search for Airbyte's ${platformName} connector ERD documentation) | Secondary reference |
| Weld | (Search for Weld's ${platformName} connector documentation if available) | Additional reference |

\`\`\`mermaid
erDiagram
    ACCOUNT ||--o{ CONTACT : "has many"
    ACCOUNT ||--o{ DEAL : "has many"
    CONTACT ||--o{ ACTIVITY : "logs"
    DEAL ||--o{ LINE_ITEM : "contains"
    DEAL }o--|| PIPELINE : "belongs to"
    PIPELINE ||--o{ STAGE : "has"

    ACCOUNT {
        string id PK
        string name
        string domain
        string industry
        datetime created_at
        datetime updated_at
        boolean is_deleted
    }

    CONTACT {
        string id PK
        string account_id FK
        string email
        string first_name
        string last_name
        string lifecycle_stage
        datetime created_at
        datetime updated_at
    }

    DEAL {
        string id PK
        string account_id FK
        string pipeline_id FK
        string stage_id FK
        decimal amount
        string currency
        date close_date
        datetime created_at
        datetime updated_at
    }
\`\`\`

#### 4.5 User Journey Flow Diagram
\`\`\`mermaid
journey
    title ${platformName} Connector User Journey
    section Discovery
      Find connector in Add Data: 5: Data Analyst
      Review documentation: 4: Data Analyst
      Check pricing/quotas: 3: Admin
    section Setup
      Configure OAuth/API Key: 3: Admin
      Test connection: 4: Data Analyst
      Select objects to sync: 5: Data Analyst
    section Configuration
      Map to BigQuery dataset: 4: Data Analyst
      Set sync schedule: 4: Data Analyst
      Configure alerts: 3: Admin
    section Operations
      Monitor sync health: 5: Admin
      Review data freshness: 5: Data Analyst
      Handle errors: 3: Admin
      Adjust configuration: 3: Admin
\`\`\`

#### 4.6 Acceptance Criteria Summary
| User Journey | Acceptance Criteria |
|--------------|---------------------|
| Discovery | Connector visible in Add Data and Create Transfer UI |
| Authentication | OAuth flow completes successfully, tokens stored securely |
| Object Selection | All ${platformName} objects listed with metadata |
| Sync Configuration | Schedule options available (24h minimum) |
| Data Transfer | All selected objects sync to BigQuery |
| Monitoring | Job metrics visible in Cloud Monitoring |
| Error Handling | Failures logged with clear remediation steps |`;
}
