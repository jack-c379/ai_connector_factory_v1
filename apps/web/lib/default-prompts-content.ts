// Default prompt templates for all agents
// This file mirrors the prompts in supabase/functions/generate-document/prompts/
// Last synced: 2026-01-20

export interface PromptContent {
  title: string;
  content: string;
}

export interface AgentPrompts {
  [sectionId: string]: PromptContent;
}

export interface AllPrompts {
  system_analysis: AgentPrompts;
  prd: AgentPrompts;
  tdd: AgentPrompts;
  rud: AgentPrompts;
  verification: AgentPrompts;
}

export const DEFAULT_PROMPTS_CONTENT: AllPrompts = {
  system_analysis: {
    overview: {
      title: "Platform Overview",
      content: `## 1. Platform Overview

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

Create a comprehensive platform overview for "\${platformName}" (Version: \${selectedVersion}).

EXTRACTED DATA:
- Platform: \${platformName}
- Type: \${extractedData.platformType || 'API/Service'}
- Description: \${extractedData.description || 'A software platform'}
- Key Features: \${JSON.stringify(extractedData.keyFeatures || [])}
- Use Cases: \${JSON.stringify(extractedData.useCases || [])}
\${additionalNotes ? \`Additional Context: \${additionalNotes}\` : ''}

Write a clear, concise platform overview that includes:

### 1.1 System Overview
- What this platform does and its primary purpose
- Market position and industry significance
- Customer base and target users
- System complexity rating (Low/Medium/High)
- API maturity level

### 1.2 Key Capabilities
Create a comprehensive table:
| Capability | Description | Business Value |
|------------|-------------|----------------|
(List 8-10 key capabilities)

### 1.3 Integration Architecture Diagram
Create a mermaid diagram showing the high-level integration architecture.
IMPORTANT: Customize the diagram based on the actual APIs and capabilities of \${platformName}

### Diagram Styling Guidelines
- Use light background colors for readability
- Prefer: light blue (#E6F3FF), light green (#E6FFE6), light yellow (#FFFDE6)
- Avoid: dark blue, dark gray, black backgrounds

### 1.4 Recommended Integration Approach
- Primary integration method
- Secondary/fallback methods
- Decision criteria for choosing approach

### 1.5 Implementation Complexity Assessment

**Note:** Actual timeline estimates require team assessment.

| Factor | Complexity | Notes |
|--------|-----------|-------|
| Authentication | Low/Medium/High | Based on auth method complexity |
| API Coverage | Low/Medium/High | Based on number of objects/endpoints |
| Rate Limiting | Low/Medium/High | Based on limit strictness |
| Data Transformation | Low/Medium/High | Based on schema complexity |
| Error Handling | Low/Medium/High | Based on error response variety |

**Writing Guidelines:**
- Be concise - include only information that aids implementation
- Avoid repetition of content covered in other documents
- Focus on platform-specific details, not generic patterns

> **Sources:** Cite the actual \${platformName} documentation URLs you referenced`
    },
    authentication: {
      title: "Authentication",
      content: `Document comprehensive authentication methods for "\${platformName}" (Version: \${selectedVersion}).

Technical Details:
\${JSON.stringify(extractedData.technicalDetails || {}, null, 2)}

Write clear, concise documentation covering:

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

### 2.1 Supported Authentication Methods
Create a detailed comparison table:
| Method | Supported | Use Case | Security Level | Complexity |
|--------|-----------|----------|----------------|------------|
| OAuth 2.0 Web Flow | Yes/No | User-driven | High | Medium |
| OAuth 2.0 JWT Bearer | Yes/No | Server-to-server | High | Low |
| API Key | Yes/No | Simple integrations | Medium | Low |
| Basic Auth | Yes/No | Legacy systems | Low | Low |
(Add all relevant methods)

### 2.2 OAuth 2.0 Flow Diagram

**Diagram Styling:** Use light background colors for readability.

\`\`\`mermaid
sequenceDiagram
    participant App as Connector App
    participant Auth as Auth Server
    participant API as \${platformName} API

    App->>Auth: 1. Request Authorization
    Auth-->>App: 2. Authorization Code
    App->>Auth: 3. Exchange Code for Token
    Auth-->>App: 4. Access Token + Refresh Token
    App->>API: 5. API Request with Bearer Token
    API-->>App: 6. API Response
\`\`\`

### 2.3 Token Lifecycle Management
| Token Type | Lifetime | Refresh Strategy | Storage Recommendation |
|------------|----------|------------------|----------------------|
| Access Token | X hours | Before expiry | Secure memory/vault |
| Refresh Token | X days | On access token refresh | Encrypted storage |

### 2.4 Authentication Implementation Notes
> **Note:** Detailed implementation code is in TDD Section 1.

### 2.5 Security Best Practices - Least Privilege

**IAM/Permission Recommendations:**
- Request only the minimum permissions needed
- Avoid broad permissions like "all tables" or "admin access"
- Prefer read-only permissions for data extraction connectors

### 2.6 Common Authentication Errors
| Error Code | Description | Resolution |
|------------|-------------|------------|
(List 5-8 common errors)

**Writing Guidelines:**
- Only include authentication methods explicitly documented for \${platformName}
- Do NOT include generic auth methods unless documented

> **Sources:** Cite the actual \${platformName} authentication documentation URLs`
    },
    api_architecture: {
      title: "API Architecture",
      content: `Document the complete API architecture for "\${platformName}" (Version: \${selectedVersion}).

Technical Details:
\${JSON.stringify(extractedData.technicalDetails || {}, null, 2)}

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

### 3.1 API Style & Conventions
| Attribute | Value |
|-----------|-------|
| API Style | REST / GraphQL / SOAP / gRPC |
| Base URL | (Extract actual \${platformName} API base URL) |
| Request Format | JSON |
| Response Format | JSON |
| Character Encoding | UTF-8 |
| Date Format | ISO 8601 |

### 3.2 API Versioning
Document how \${platformName} handles API versioning.

### 3.3 Endpoint Structure
Document the endpoint naming conventions and structure.

### 3.4 Request/Response Patterns
Common patterns used across the API.

> **Sources:** Cite the actual \${platformName} API documentation URLs`
    },
    api_objects: {
      title: "API Objects",
      content: `Document all API objects and entities for "\${platformName}" (Version: \${selectedVersion}).

API Objects Found: \${JSON.stringify(extractedData.apiObjects || [])}
Endpoints: \${JSON.stringify(extractedData.endpoints || [])}

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

### 4.1 Core Objects Reference

**MANDATORY:** List ALL \${platformName} API objects (minimum 20 core objects, target 20-50+).

| Object Name | Endpoint | Methods | Description | Key Fields |
|-------------|----------|---------|-------------|------------|
(List all objects)

### 4.2 Object Relationships
Document relationships between objects (parent-child, references, etc.)

### 4.3 Object Categories
Group objects by category (CRM, Marketing, Sales, etc.)

> **Sources:** Cite the actual \${platformName} object documentation URLs`
    },
    pagination: {
      title: "Pagination & Rate Limiting",
      content: `## 5. Pagination & Rate Limiting

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

Document pagination strategies and rate limiting for "\${platformName}" (Version: \${selectedVersion}).

Technical Details:
- Pagination: \${JSON.stringify(extractedData.technicalDetails?.pagination || {})}
- Rate Limits: \${JSON.stringify(extractedData.technicalDetails?.rateLimits || {})}

### 5.1 Pagination Methods
| Method | Support | Use Case |
|--------|---------|----------|
| Cursor-based | Yes/No | Large datasets |
| Offset-based | Yes/No | Small datasets |
| Page-based | Yes/No | UI pagination |

### 5.2 Rate Limit Overview
| Endpoint Type | Limit | Window | Notes |
|---------------|-------|--------|-------|
(Document actual limits)

### 5.3 Rate Limit Headers
Document the rate limit headers returned by the API.

> **Sources:** Cite the actual \${platformName} pagination and rate limit documentation`
    },
    error_handling: {
      title: "Error Handling",
      content: `## 6. Error Handling

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

Document comprehensive error handling for "\${platformName}" (Version: \${selectedVersion}).

### 6.1 HTTP Status Code Reference
| Code | Meaning | Retryable | Action Required |
|------|---------|-----------|-----------------|
| 200 | Success | N/A | Process response |
| 400 | Bad Request | No | Fix request |
| 401 | Unauthorized | No | Re-authenticate |
| 403 | Forbidden | No | Check permissions |
| 404 | Not Found | No | Verify resource |
| 429 | Rate Limited | Yes | Wait and retry |
| 500 | Server Error | Yes | Retry with backoff |

### 6.2 Error Response Format
Document the standard error response structure.

### 6.3 Error Recovery Strategies
Document recommended recovery strategies for each error type.

> **Sources:** Cite the actual \${platformName} error documentation`
    },
    data_types: {
      title: "Data Types & Schema Mapping",
      content: `## 7. Data Types & Schema Mapping

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

Document data types and schema mapping for "\${platformName}" (Version: \${selectedVersion}).

Data Formats: \${extractedData.technicalDetails?.dataFormats || 'JSON'}

### 7.1 Primitive Type Mappings
| \${platformName} Type | JSON Type | BigQuery Type | Snowflake Type | Notes |
|----------------------|-----------|---------------|----------------|-------|
| string | string | STRING | VARCHAR | Variable length |
| integer | number | INT64 | INTEGER | 64-bit signed |
| boolean | boolean | BOOL | BOOLEAN | true/false |
| datetime | string | TIMESTAMP | TIMESTAMP_NTZ | ISO 8601 |

### 7.2 Complex Type Handling
Document handling of nested objects, arrays, and custom types.

> **Sources:** Cite the actual \${platformName} data type documentation`
    },
    sync_strategies: {
      title: "Sync Strategies",
      content: `## 8. Sync Strategies

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

Document sync strategies for "\${platformName}" (Version: \${selectedVersion}).

### 8.1 Sync Strategy Overview
| Strategy | When to Use | Pros | Cons |
|----------|-------------|------|------|
| Full Refresh | Small datasets | Simple | Slow for large data |
| Incremental | Large datasets | Efficient | Complex state |
| CDC/Webhooks | Real-time needs | Instant | Requires setup |

### 8.2 Incremental Sync Fields
Document which fields support incremental sync for each object.

### 8.3 Change Detection Methods
Document how changes are detected for incremental syncs.

> **Sources:** Cite the actual \${platformName} sync documentation`
    },
    connector_design: {
      title: "Connector Design",
      content: `## 9. Connector Design

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

Design a comprehensive connector architecture for "\${platformName}" (Version: \${selectedVersion}).

### 9.1 High-Level Architecture

\`\`\`mermaid
graph TB
    subgraph "Source: \${platformName}"
        SRC[("\${platformName} Database")]
        API["API Gateway"]
    end
    subgraph "DTS Connector"
        AUTH["Authentication"]
        EXTRACT["Extraction Engine"]
        TRANSFORM["Schema Mapping"]
    end
    subgraph "Destination"
        BQ["BigQuery"]
    end
    SRC --> API --> AUTH --> EXTRACT --> TRANSFORM --> BQ
\`\`\`

### 9.2 Component Design
Document the key components and their responsibilities.

### 9.3 Data Flow
Document the data flow from source to destination.

> **Sources:** Cite design patterns from Google DTS documentation`
    },
    recommendations: {
      title: "Recommendations",
      content: `## 10. Implementation Recommendations

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

Provide comprehensive implementation recommendations for "\${platformName}" (Version: \${selectedVersion}).

### 10.1 Implementation Roadmap

| Phase | Focus | Priority |
|-------|-------|----------|
| Phase 1 | Core authentication & objects | High |
| Phase 2 | Incremental sync | High |
| Phase 3 | Advanced features | Medium |

### 10.2 Technical Recommendations
- Authentication approach
- Rate limit handling strategy
- Error recovery approach

### 10.3 Best Practices
Key best practices for \${platformName} integration.

### 10.4 Next Steps
Recommended next steps for the implementation team.

> **Sources:** Cite the actual \${platformName} best practices documentation`
    }
  },
  prd: {
    executive_summary: {
      title: "Executive Summary",
      content: `## 1. Executive Summary

Write a comprehensive executive summary for a DTS connector PRD for "\${platformName}" (Version: \${selectedVersion}).

**REFERENCE QUALITY STANDARD:** Match Google's internal DTS PRDs.

Platform: \${platformName}
Type: \${extractedData.platformType || 'API/Service'}
Description: \${extractedData.description || 'A software platform'}
\${additionalNotes ? \`Additional Context: \${additionalNotes}\` : ''}

### Key Points to Cover:
- Product vision and strategic alignment
- Target customers and use cases
- Key capabilities and differentiators
- Success metrics overview

> **Sources:** Reference internal Google DTS PRD standards`
    },
    problem_statement: {
      title: "Problem Statement",
      content: `## 2. Problem Statement

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Define the problem statement for "\${platformName}" integration.

Use Cases: \${JSON.stringify(extractedData.useCases || [])}

### 2.1 Current State
Describe the current challenges customers face.

### 2.2 Customer Pain Points
- Data silos and integration challenges
- Manual data movement processes
- Lack of real-time insights

### 2.3 Market Opportunity
Quantify the market opportunity for this connector.

> **Sources:** Reference market research and customer feedback`
    },
    goals_objectives: {
      title: "Goals & Objectives",
      content: `## 3. Goals & Objectives

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Define goals and objectives for "\${platformName}" integration.

### 3.1 Primary Goals
- Enable seamless data transfer from \${platformName} to BigQuery
- Support both full and incremental sync modes
- Achieve feature parity with competitors

### 3.2 Success Criteria
| Metric | Target | Measurement |
|--------|--------|-------------|
| Object coverage | 20+ objects | Count of supported objects |
| Sync reliability | 99.9% | Success rate |
| Data freshness | < 1 hour | Latency measurement |

### 3.3 Non-Goals
List what is explicitly out of scope.

> **Sources:** Align with DTS product strategy`
    },
    competitive_landscape: {
      title: "Competitive Landscape",
      content: `## 4. Competitive Landscape

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Analyze the competitive landscape for "\${platformName}" data integration.

**CRITICAL REQUIREMENT:** Use real, researched data about competitors.

### 4.1 Existing Connector Solutions

| Vendor | Connector Available | Objects Supported | Sync Modes |
|--------|---------------------|-------------------|------------|
| Fivetran | Yes/No | Research | Full/Incremental |
| Airbyte | Yes/No | Research | Full/Incremental |
| Stitch | Yes/No | Research | Full/Incremental |

### 4.2 Feature Comparison Matrix

| Feature | DTS (Proposed) | Fivetran | Airbyte |
|---------|----------------|----------|---------|
| Object Coverage | 20-50+ | Research | Research |
| Custom Objects | Yes | Research | Research |
| Incremental | Yes | Research | Research |

### 4.3 Competitive Advantages
Why choose DTS over competitors.

### 4.4 Market Positioning
Position DTS as the native Google Cloud solution.

> **Sources:** Cite competitor documentation URLs`
    },
    user_stories: {
      title: "Critical User Journeys",
      content: `## 4. Critical User Journeys

**REFERENCE FORMAT:** Match Google DTS PRD user journey format.

Key Features: \${JSON.stringify(extractedData.keyFeatures || [])}
Use Cases: \${JSON.stringify(extractedData.useCases || [])}

### User Story Format:
As a [role], I want to [action], so that [benefit].

### 4.1 Data Engineer Journey
As a data engineer, I want to sync \${platformName} data to BigQuery...

### 4.2 Data Analyst Journey
As a data analyst, I want fresh \${platformName} data...

### 4.3 Business User Journey
As a business user, I want automated reporting...

> **Sources:** Based on customer research and feedback`
    },
    functional_requirements: {
      title: "Functional Requirements",
      content: `## 5. Functional Requirements

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Define functional requirements for "\${platformName}" integration.

### 5.1 Core Requirements

| ID | Requirement | Priority | Notes |
|----|-------------|----------|-------|
| FR-1 | Support OAuth 2.0 authentication | P0 | Required |
| FR-2 | Support full refresh sync | P0 | Required |
| FR-3 | Support incremental sync | P0 | Required |
| FR-4 | Support 20+ core objects | P0 | Required |

### 5.2 Data Requirements
- Source data integrity
- Schema preservation
- Type mappings

### 5.3 User Interface Requirements
- Configuration UI in Cloud Console
- Monitoring dashboards
- Error reporting

> **Sources:** Based on DTS platform requirements`
    },
    technical_requirements: {
      title: "Technical Requirements",
      content: `## 6. Technical Requirements

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Define technical requirements for "\${platformName}" integration.

Technical Details: \${JSON.stringify(extractedData.technicalDetails || {}, null, 2)}

### 6.1 Performance Requirements
| Metric | Requirement |
|--------|-------------|
| Throughput | 10K records/minute |
| Latency | < 1 hour freshness |
| Scalability | Handle 100M+ records |

### 6.2 Security Requirements
- Encrypted credential storage
- VPC-SC support
- Audit logging

### 6.3 Reliability Requirements
- 99.9% availability
- Automatic retry on failure
- Graceful degradation

> **Sources:** Based on DTS platform standards`
    },
    api_integration: {
      title: "API Integration",
      content: `## 7. API Integration

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Detail the API integration approach for "\${platformName}".

Technical Details: \${JSON.stringify(extractedData.technicalDetails || {}, null, 2)}
API Objects: \${JSON.stringify(extractedData.apiObjects || [])}

### 7.1 API Overview
Document the \${platformName} API capabilities.

### 7.2 Authentication Integration
How authentication will be implemented.

### 7.3 Data Extraction Methods
Methods for extracting data from each object type.

### 7.4 Rate Limit Handling
Strategy for handling API rate limits.

> **Sources:** Cite the actual \${platformName} API documentation`
    },
    assumptions_dependencies: {
      title: "Assumptions & Dependencies",
      content: `## 8. Assumptions & Dependencies

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Document all assumptions and dependencies for "\${platformName}" connector.

### 8.1 Assumptions
| ID | Assumption | Risk if Wrong |
|----|------------|---------------|
| A-1 | \${platformName} API will remain stable | Medium |
| A-2 | Rate limits are sufficient | Low |
| A-3 | All objects support filtering | Medium |

### 8.2 Dependencies
| Dependency | Type | Status |
|------------|------|--------|
| DTS Platform | Internal | Available |
| BigQuery | Internal | Available |
| \${platformName} API | External | Available |

### 8.3 Risks
Document key risks and mitigation strategies.

> **Sources:** Based on technical analysis`
    },
    success_metrics: {
      title: "Success Metrics",
      content: `## 8. Success Metrics, Instrumentation & Test Coverage

**REFERENCE FORMAT:** Match Google DTS PRD metrics section.

### 8.1 Key Performance Indicators

| KPI | Target | Measurement Method |
|-----|--------|-------------------|
| Adoption | 100 customers in 6 months | Cloud Console analytics |
| Reliability | 99.9% sync success | Monitoring dashboards |
| Performance | < 1 hour latency | Latency tracking |

### 8.2 Instrumentation Plan
- Sync success/failure metrics
- Latency tracking
- Error categorization

### 8.3 Test Coverage
- Unit tests: 80% coverage
- Integration tests: All endpoints
- E2E tests: Critical paths

> **Sources:** Based on DTS metrics standards`
    },
    timeline: {
      title: "Timeline",
      content: `## 9. Timeline & Milestones

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Create project timeline for "\${platformName}" integration.

### 9.1 Project Timeline

| Phase | Duration | Key Deliverables |
|-------|----------|------------------|
| Discovery | 2 weeks | Technical analysis |
| Development | 8 weeks | Core connector |
| Testing | 2 weeks | QA and UAT |
| Launch | 1 week | GA release |

### 9.2 Milestones
- M1: Design complete
- M2: Alpha release
- M3: Beta release
- M4: GA release

### 9.3 Resource Requirements
Team composition and allocation.

> **Sources:** Based on DTS project standards`
    },
    risks: {
      title: "Risks & Mitigation",
      content: `## 10. Risks & Mitigation

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Identify risks for "\${platformName}" integration.

### 10.1 Risk Assessment

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| API changes | Medium | High | Version monitoring |
| Rate limits | Low | Medium | Proactive throttling |
| Data quality | Medium | Medium | Validation checks |

### 10.2 Technical Risks
- API stability
- Scale limitations
- Schema evolution

### 10.3 Business Risks
- Competitor features
- Customer adoption
- Market timing

> **Sources:** Based on project risk assessment`
    }
  },
  tdd: {
    authentication: {
      title: "Authentication",
      content: `## 1. Authentication

**REFERENCE FORMAT:** Match Google DTS TDD authentication section (Klaviyo/HubSpot style).

Based on "\${platformName}" (Version: \${selectedVersion}), document all authentication methods.

Technical Details:
\${JSON.stringify(extractedData.technicalDetails?.authentication || {}, null, 2)}

### 1.1 Supported Authentication Modes
| Mode | Type | Recommendation |
|------|------|----------------|
| API Key | Primary | **Recommended** for DTS |
| OAuth 2.0 | Alternative | For public apps |

### 1.2 API Key Authentication Implementation
How to generate and use API keys.

### 1.3 OAuth 2.0 Implementation (If Supported)
Step-by-step OAuth implementation.

### Token Expiry - SOURCE REQUIRED
**CRITICAL:** Token expiry times MUST come from official documentation.
- If not documented, write: "Token expiry not documented - verify with API provider"

### 1.4 Authentication Flow Diagram
Mermaid sequence diagram for auth flow.

### 1.5 Authentication Implementation Notes
**Note:** Full implementation uses standard DTS framework patterns.

### Code Examples Guidelines
**INCLUDE:** API request/response examples (curl or HTTP)
**DO NOT INCLUDE:** Full Java class implementations

> **Sources:** Cite the actual \${platformName} authentication documentation URLs`
    },
    supported_objects: {
      title: "Supported Objects",
      content: `## 2. Supported \${platformName} Objects

**REFERENCE FORMAT:** Match Google DTS TDD supported objects section.

Based on "\${platformName}" (Version: \${selectedVersion}), create a COMPLETE listing of ALL available objects.

API Objects Found: \${JSON.stringify(extractedData.apiObjects || [])}
Endpoints: \${JSON.stringify(extractedData.endpoints || [])}

### 2.1 Complete Object Catalog

**MANDATORY:** List ALL \${platformName} API objects (minimum 20+).

| Object | Endpoint | Methods | Incremental | Key Fields |
|--------|----------|---------|-------------|------------|
(List all objects with complete details)

### 2.2 Object Categories
Group objects by functional category.

### 2.3 Object Relationships
Document parent-child and reference relationships.

> **Sources:** Cite the actual \${platformName} API object documentation`
    },
    fetching_methods: {
      title: "Data Fetching Methods",
      content: `## 3. Data Fetching Methods

Based on "\${platformName}" (Version: \${selectedVersion}), document all available data fetching methods.

Technical Details:
\${JSON.stringify(extractedData.technicalDetails || {}, null, 2)}

### 3.1 Fetching Method Overview
| Method | Use Case | Performance |
|--------|----------|-------------|
| Single Record | Lookup by ID | Fast |
| List/Query | Bulk retrieval | Varies |
| Batch | Multiple records | Efficient |

### 3.2 API Call Patterns
Document common API call patterns.

### 3.3 Query Parameters
Document available query parameters for filtering and sorting.

> **Sources:** Cite the actual \${platformName} API documentation`
    },
    data_type_mapping: {
      title: "Data Type Mappings",
      content: `## 4. Data Type Mappings

Based on "\${platformName}" (Version: \${selectedVersion}), document complete data type mappings.

Data Formats: \${extractedData.technicalDetails?.dataFormats || 'JSON'}

### 4.1 Complete Type Mapping Table

| \${platformName} Type | JSON Type | BigQuery Type | Snowflake Type | Notes |
|----------------------|-----------|---------------|----------------|-------|
| string | string | STRING | VARCHAR(16777216) | Variable length |
| id | string | STRING | VARCHAR(255) | Fixed format |
| integer | number | INT64 | INTEGER | 64-bit signed |
| boolean | boolean | BOOL | BOOLEAN | true/false |
| datetime | string | TIMESTAMP | TIMESTAMP_NTZ | ISO 8601 |

### 4.2 Complex Type Handling
| Source Type | Strategy | Target Type |
|-------------|----------|-------------|
| Nested Object | Flatten | Multiple columns |
| Array | JSON stringify | STRING |

### 4.3 Null Value Handling
**IMPORTANT:** NULL is a value, not a data type.

| Scenario | BigQuery Handling | Snowflake Handling |
|----------|-------------------|-------------------|
| Explicit null | NULL value | NULL value |
| Missing field | NULL value | NULL value |
| Empty string | Empty string "" | Empty string "" |

> **Sources:** Cite the actual \${platformName} data type documentation`
    },
    rate_limits: {
      title: "Rate Limits & Pagination",
      content: `## 5. Rate Limits & Pagination

**REFERENCE FORMAT:** Match Google DTS TDD rate limits section.

Based on "\${platformName}" (Version: \${selectedVersion}), document ACTUAL rate limits.

Rate Limits: \${JSON.stringify(extractedData.technicalDetails?.rateLimits || {})}
Pagination: \${JSON.stringify(extractedData.technicalDetails?.pagination || {})}

### Rate Limits - SOURCE REQUIRED

**For each rate limit value, you MUST:**
1. Quote the exact value from documentation
2. Provide the documentation URL/section
3. If not documented, write: "Rate limits not publicly documented"

### 5.1 Rate Limit Overview
| Object/Endpoint | Burst Limit | Sustained Limit | Notes |
|-----------------|-------------|-----------------|-------|
(Document ACTUAL values from \${platformName} docs)

### 5.2 Rate Limit HTTP Headers
| Header | Description | Example |
|--------|-------------|---------|
| X-RateLimit-Limit | Maximum requests | 100 |
| X-RateLimit-Remaining | Remaining requests | 75 |
| Retry-After | Seconds until retry | 30 |

### 5.3 Pagination Configuration
| Parameter | Value | Notes |
|-----------|-------|-------|
| Max records per call | [FROM DOCS] | |
| Pagination type | Cursor/Offset | |

> **Sources:** Cite the actual \${platformName} rate limiting documentation URL`
    },
    error_handling: {
      title: "Error Handling & Resolution",
      content: `## 6. Error Handling & Resolution

Based on "\${platformName}" (Version: \${selectedVersion}), document comprehensive error handling.

**IMPORTANT:** Include complete HTTP to DTS error code mapping.

### CRITICAL: Retry Logic Rules

**ONLY these errors should be Retryable=Yes:**
- 429 Too Many Requests (rate limiting)
- 5XX Server Errors (500, 502, 503, 504)

**These errors should NEVER be retried:**
- 4XX Client Errors (400, 401, 403, 404, 405, 408, 409, 422, 423)
- 401 should trigger re-authentication flow, not retry

### 6.1 Complete HTTP Status to DTS Error Code Mapping

| HTTP Status | Status Message | DTS Error Code | Retryable | Resolution |
|-------------|----------------|----------------|-----------|------------|
| 200 | OK | N/A | N/A | Process response |
| 400 | Bad Request | INVALID_ARGUMENT | No | Fix request |
| 401 | Unauthorized | UNAUTHENTICATED | No* | *Re-auth flow |
| 403 | Forbidden | PERMISSION_DENIED | No | Check permissions |
| 404 | Not Found | NOT_FOUND | No | Verify resource |
| 429 | Too Many Requests | RESOURCE_EXHAUSTED | Yes | Wait and retry |
| 500 | Internal Server Error | UNAVAILABLE | Yes | Retry with backoff |
| 503 | Service Unavailable | UNAVAILABLE | Yes | Retry with backoff |

### 6.2 Error Response Structure
Document the standard error response format.

### 6.3 Error Recovery Flow
Mermaid flowchart for error recovery.

> **Sources:** Cite the actual \${platformName} error code documentation`
    },
    batching_strategies: {
      title: "Batching Strategies",
      content: `## 7. Batching Strategies

Based on "\${platformName}" (Version: \${selectedVersion}), document optimal batching strategies.

### 7.1 Batch Size Recommendations
| Object Type | Recommended Batch Size | Max Batch Size | Notes |
|-------------|------------------------|----------------|-------|
| Contacts | 100 | 1000 | Balance speed vs rate limits |
| Events | 500 | 5000 | High volume |

### 7.2 Batch Processing Flow
Document the batch processing workflow.

### 7.3 Parallel Processing
Guidelines for parallel batch processing.

> **Sources:** Cite the actual \${platformName} batch API documentation`
    },
    implementation_approach: {
      title: "Implementation Approach",
      content: `## 8. Implementation Approach

Based on "\${platformName}" (Version: \${selectedVersion}), provide implementation recommendations.

Technical Details:
\${JSON.stringify(extractedData.technicalDetails || {}, null, 2)}

### 8.1 Recommended Approach
| Aspect | Recommendation | Rationale |
|--------|----------------|-----------|
| Auth | API Key | Simpler, competitor parity |
| Sync | Incremental | Efficiency |
| Pagination | Cursor | Consistency |

### 8.2 Implementation Phases
1. Phase 1: Core authentication and objects
2. Phase 2: Incremental sync
3. Phase 3: Advanced features

### 8.3 Trade-off Analysis
Document key trade-offs and decisions.

> **Sources:** Based on technical analysis`
    },
    partitioning_strategy: {
      title: "Partitioning Strategy",
      content: `## 9. Partitioning Strategy

**REFERENCE FORMAT:** Match Google DTS TDD partitioning strategy (HubSpot reference).

Based on "\${platformName}" (Version: \${selectedVersion}), define partitioning strategy for ALL entities.

### CRITICAL: Verify Partitioning Support from Source

**Before claiming datetime filtering support:**
1. Verify API docs explicitly show filter parameters
2. If no filter documented, mark as "No"
3. Do NOT assume datetime fields are filterable

**Default assumption:** If not explicitly documented, assume "No".

### 9.1 Entity Partitioning Matrix

| Entity | Server-Side Filterable? | DateTime Partitionable? | Partition Field | Notes |
|--------|------------------------|------------------------|-----------------|-------|
| Contacts | Yes/No | Yes/No/Unknown | field | Cite source |

### 9.2 BigQuery Partitioning Mapping
| \${platformName} Entity | BigQuery Table | Partition Type | Partition Field |
|------------------------|----------------|----------------|-----------------|
(Map entities to BigQuery partitioning)

> **Sources:** Cite the actual \${platformName} API filtering documentation`
    },
    open_questions: {
      title: "Open Questions & Final Recommendations",
      content: `## 10. Open Questions & Final Recommendations

**REFERENCE FORMAT:** Match Google DTS TDD open questions format.

Based on "\${platformName}" (Version: \${selectedVersion}), document open questions.

### 10.1 Open Questions for Team Discussion

| ID | Question | Impact | Owner |
|----|----------|--------|-------|
| Q1 | [Question about authentication approach] | High | TL |
| Q2 | [Question about rate limit handling] | Medium | Dev |

### 10.2 Final Recommendations
Key recommendations for implementation.

### 10.3 Next Steps
Recommended next steps for the team.

> **Sources:** Based on technical analysis`
    },
    architecture_overview: {
      title: "Architecture Overview",
      content: `## 11. Architecture Overview

**REFERENCE FORMAT:** Match Google DTS TDD format (HubSpot/Klaviyo reference).

Document complete connector architecture for "\${platformName}" integration.

### 11.1 System Architecture Diagram

\`\`\`mermaid
graph TB
    subgraph "Source: \${platformName}"
        API["\${platformName} API"]
    end
    subgraph "DTS Connector"
        AUTH["Auth Handler"]
        FETCH["Data Fetcher"]
        TRANSFORM["Transformer"]
    end
    subgraph "Destination"
        BQ["BigQuery"]
    end
    API --> AUTH --> FETCH --> TRANSFORM --> BQ
\`\`\`

### 11.2 Component Responsibilities
Document each component's role.

### 11.3 Data Flow
Document data flow through the system.

> **Sources:** Based on DTS architecture patterns`
    },
    assumptions_dependencies: {
      title: "Technical Assumptions & Dependencies",
      content: `## 12. Technical Assumptions & Dependencies

**REFERENCE FORMAT:** Match Google DTS TDD format (HubSpot/Klaviyo reference).

Document all technical assumptions and dependencies for "\${platformName}" connector.

### 12.1 Technical Assumptions
| ID | Assumption | Risk if Wrong | Mitigation |
|----|------------|---------------|------------|
| TA-1 | API rate limits sufficient | Medium | Proactive throttling |
| TA-2 | All objects support filtering | Medium | Full refresh fallback |

### 12.2 Dependencies
| Dependency | Type | Status | Notes |
|------------|------|--------|-------|
| DTS Platform | Internal | Available | Core platform |
| \${platformName} API | External | Available | Production API |

### 12.3 Constraints
Document technical constraints and limitations.

> **Sources:** Based on technical analysis`
    },
    ddl_handling: {
      title: "DDL Handling (Schema Evolution)",
      content: `## 13. DDL Handling (Schema Evolution)

**REFERENCE FORMAT:** Match Google DTS TDD format (HubSpot/Klaviyo reference).

Document DDL handling strategies for "\${platformName}" connector.

### 13.1 Schema Evolution Support
| Change Type | Handling | BigQuery Impact |
|-------------|----------|-----------------|
| New column | Auto-add | ALTER TABLE ADD |
| Column removed | Keep (nullable) | No change |
| Type change | Depends | May require migration |

### 13.2 Detection Methods
How schema changes are detected.

### 13.3 Migration Strategies
Strategies for handling breaking changes.

> **Sources:** Based on DTS DDL handling patterns`
    }
  },
  rud: {
    authentication_guide: {
      title: "Authentication Implementation Guide",
      content: `## 1. Authentication Implementation Guide

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate step-by-step authentication implementation guide for **\${platformName}** connector.

### 1.1 Available Authentication Methods
| Method | Prefixes/Format | When to Use |
|--------|-----------------|-------------|
(List all available methods)

### 1.2 Step-by-Step: API Key Authentication

**Step 1: Obtain API Key**
- Navigate to dashboard
- Generate key with required scopes

**Step 2: Use in Requests**
\`\`\`bash
curl -X GET "https://api.\${platformName.toLowerCase()}.com/v1/endpoint" \\
  -H "Authorization: Bearer YOUR_API_KEY"
\`\`\`

### 1.3 Step-by-Step: OAuth 2.0 (if supported)
OAuth implementation steps.

### 1.4 Token Lifecycle Management
| Token Type | Typical Lifetime | Refresh Strategy |
|------------|------------------|------------------|
| Access Token | [FROM DOCS] | Before expiry |
| Refresh Token | [FROM DOCS] | On access refresh |

> **Sources:** Cite the actual \${platformName} authentication documentation URLs`
    },
    object_discovery: {
      title: "Object Discovery & Schema Fetching",
      content: `## 2. Object Discovery & Schema Fetching

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate documentation for discovering objects and fetching schema from **\${platformName}**.

### 2.1 Object Discovery Methods
How to discover available objects.

### 2.2 Schema Fetching
How to retrieve object schemas.

### 2.3 Dynamic Schema Support
Handling custom fields and dynamic schemas.

> **Sources:** Cite the actual \${platformName} schema documentation`
    },
    pagination_implementation: {
      title: "Pagination Implementation",
      content: `## 3. Pagination Implementation

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate pagination implementation documentation for **\${platformName}** connector.

### 3.1 Pagination Types Supported
| Type | Use Case | Implementation |
|------|----------|----------------|
| Cursor | Large datasets | Recommended |
| Offset | Small datasets | Simple |

### 3.2 Implementation Examples
\`\`\`bash
# First page
curl -X GET "https://api.\${platformName.toLowerCase()}.com/v1/resource?page[size]=100"

# Next page with cursor
curl -X GET "https://api.\${platformName.toLowerCase()}.com/v1/resource?page[cursor]=abc123"
\`\`\`

> **Sources:** Cite the actual \${platformName} pagination documentation`
    },
    rate_limit_handling: {
      title: "Rate Limit Handling",
      content: `## 4. Rate Limit Handling

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate rate limit handling documentation for **\${platformName}** connector.

### 4.1 Rate Limit Detection
How to detect rate limiting from responses.

### 4.2 Handling Strategy
- Read Retry-After header
- Implement exponential backoff
- Maximum retries: 10

### 4.3 Proactive Throttling
Strategies to avoid hitting rate limits.

> **Sources:** Cite the actual \${platformName} rate limit documentation`
    },
    incremental_sync: {
      title: "Incremental Sync Implementation",
      content: `## 5. Incremental Sync Implementation

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate incremental sync documentation for **\${platformName}** connector.

### 5.1 Incremental Sync Support by Object
| Object | Supported | Filter Field | Notes |
|--------|-----------|--------------|-------|
(List all objects with incremental support)

### 5.2 Implementation Approach
How to implement incremental sync.

### 5.3 Watermark Management
How to track and store sync watermarks.

> **Sources:** Cite the actual \${platformName} filtering documentation`
    },
    error_retry_strategies: {
      title: "Error Handling & Retry Strategies",
      content: `## 6. Error Handling & Retry Strategies

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate error handling documentation for **\${platformName}** connector.

### CRITICAL: Retry Logic Rules

**ONLY Retryable:**
- 429 Too Many Requests
- 5XX Server Errors

**NEVER Retry:**
- 4XX Client Errors
- 401 should trigger re-auth, not retry

### 6.1 HTTP Status Code Mapping
| HTTP Code | DTS Error Code | Retryable | Resolution |
|-----------|----------------|-----------|------------|
| 400 | INVALID_ARGUMENT | No | Fix request |
| 401 | UNAUTHENTICATED | No* | *Re-auth flow |
| 429 | RESOURCE_EXHAUSTED | Yes | Wait and retry |
| 500 | UNKNOWN | Yes | Retry with backoff |

### 6.2 Retry Strategy
- Exponential backoff with jitter
- Max 5 retries for server errors
- Max 10 retries for rate limits

> **Sources:** Cite the actual \${platformName} error codes documentation`
    },
    data_type_handling: {
      title: "Data Type Handling & Nested Structures",
      content: `## 7. Data Type Handling & Nested Structures

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate data type handling documentation for **\${platformName}** connector.

### 7.1 Type Conversion Table
| Source Type | Target Type | Conversion |
|-------------|-------------|------------|
| string | STRING | Direct |
| number | INT64/FLOAT64 | Based on precision |
| boolean | BOOL | Direct |

### 7.2 Nested Structure Handling
How to handle nested objects and arrays.

### 7.3 Special Cases
Handling of special data types.

> **Sources:** Cite the actual \${platformName} data type documentation`
    },
    sandbox_production: {
      title: "Sandbox vs Production Differences",
      content: `## 8. Sandbox vs Production Differences

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate sandbox vs production documentation for **\${platformName}** connector.

### 8.1 Environment Differences
| Aspect | Sandbox | Production |
|--------|---------|------------|
| Base URL | sandbox.api... | api... |
| Rate Limits | Lower | Full |
| Data | Test data | Real data |

### 8.2 Configuration
How to switch between environments.

### 8.3 Testing Recommendations
Best practices for testing in sandbox.

> **Sources:** Cite the actual \${platformName} environment documentation`
    },
    complete_object_reference: {
      title: "Complete Object & Field Reference",
      content: `## 9. Complete Object & Field Reference

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate comprehensive object and field reference for **\${platformName}** connector.

### 9.1 Object Reference

For each object, document:
- Endpoint
- Available methods
- Key fields
- Relationships

### 9.2 Field Types
| Field Type | Description | Example |
|------------|-------------|---------|
(Document all field types)

### 9.3 Custom Fields
How to handle custom/dynamic fields.

> **Sources:** Cite the actual \${platformName} API reference documentation`
    },
    troubleshooting_guide: {
      title: "Troubleshooting Guide",
      content: `## 10. Troubleshooting Guide

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate troubleshooting guide for **\${platformName}** connector.

### 10.1 Common Issues

| Issue | Cause | Resolution |
|-------|-------|------------|
| 401 Unauthorized | Invalid API key | Verify key in dashboard |
| 429 Rate Limited | Too many requests | Implement backoff |
| Missing data | Incorrect filters | Check filter syntax |

### 10.2 Debugging Tips
How to debug common problems.

### 10.3 Support Resources
Links to support documentation and channels.

> **Sources:** Cite the actual \${platformName} troubleshooting documentation`
    }
  },
  verification: {
    data_consistency: {
      title: "Data Consistency Verification",
      content: `## Data Consistency Verification

You are a quality assurance agent verifying that generated documentation accurately reflects the source data.

### SOURCE OF TRUTH - Extracted Data:
**Platform Information:**
- Platform Name: "\${platformName}"
- Base URL: "\${baseUrl}"
- Version: "\${version}"

### VERIFICATION TASKS:

1. **Platform Name Consistency**
   - Verify platform name is used consistently
   - Flag any variations or typos

2. **URL/Endpoint Accuracy**
   - Verify base URL is correctly referenced
   - Check API endpoints are consistent

3. **Authentication Method Accuracy**
   - Verify documented auth methods match extracted data

4. **API Objects Verification**
   - Verify all mentioned objects exist in source

5. **Partitioning Claims Validation**
   - Verify filter field exists for claimed datetime partitioning
   - Default: If not documented, assume "No"

### OUTPUT FORMAT:
\`\`\`json
{
  "passed": true/false,
  "score": 0-100,
  "issues": [...]
}
\`\`\``
    },
    hallucination_check: {
      title: "Hallucination Detection",
      content: `## Hallucination Detection

You are a fact-checking agent identifying FABRICATED information.

A hallucination is content that:
- Invents specific URLs not in the source
- Claims features not documented
- Makes up specific numbers (rate limits, quotas)
- Creates fictional API objects
- Fabricates code examples

### DETECTION CRITERIA:

1. **Fabricated URLs/Endpoints**
2. **Invented Features**
3. **Made-up Metrics/Numbers**
4. **Fictional API Objects**
5. **Unsupported Technical Claims**

6. **Invalid Retry Classifications**
   - 4XX errors (except 429) marked as retryable - CRITICAL ERROR
   - Only 429 and 5XX should be retryable

7. **Fabricated Token Expiry Times**
   - Specific lifetime claims without source citation
   - Mark as hallucination if not in extracted data

### OUTPUT FORMAT:
\`\`\`json
{
  "passed": true/false,
  "hallucinationsFound": [...],
  "summary": "Assessment"
}
\`\`\``
    },
    quality_scoring: {
      title: "Quality Scoring & Final Report",
      content: `## Quality Scoring & Final Report

Generate the final quality assessment for \${platformName} documentation.

### Scoring Criteria:
| Category | Weight | Description |
|----------|--------|-------------|
| Accuracy | 30% | Data matches source |
| Completeness | 25% | All sections covered |
| Consistency | 20% | No contradictions |
| Clarity | 15% | Well-written |
| Format | 10% | Proper structure |

### OUTPUT FORMAT:
\`\`\`json
{
  "overallScore": 0-100,
  "categoryScores": {...},
  "passed": true/false,
  "summary": "Assessment"
}
\`\`\``
    },
    table_validation: {
      title: "Table Structure Validation",
      content: `## Table Structure Validation

Validate that all tables meet required structure and quality standards.

### Validation Rules:
1. Tables must have headers
2. All rows must have same column count
3. No empty cells (use "N/A" if needed)
4. Proper alignment

### OUTPUT FORMAT:
\`\`\`json
{
  "passed": true/false,
  "tablesValidated": number,
  "issues": [...]
}
\`\`\``
    },
    code_syntax_check: {
      title: "Code Syntax Verification",
      content: `## Code Syntax Verification

Validate that all code examples are correct and production-ready.

### Validation Rules:
1. Syntax is valid for the language
2. No placeholder values in final output
3. Proper error handling shown
4. Consistent style

### OUTPUT FORMAT:
\`\`\`json
{
  "passed": true/false,
  "codeBlocksValidated": number,
  "issues": [...]
}
\`\`\``
    },
    cross_reference_check: {
      title: "Cross-Reference Validation",
      content: `## Cross-Reference Validation

Verify consistency across all generated documents for \${platformName}.

### Validation Rules:
1. Platform name consistent across all docs
2. API objects referenced consistently
3. Auth methods match across docs
4. No contradicting information

### OUTPUT FORMAT:
\`\`\`json
{
  "passed": true/false,
  "documentsChecked": number,
  "inconsistencies": [...]
}
\`\`\``
    }
  }
};

// Helper to get prompt content by agent and section
export function getPromptContent(agentType: string, sectionId: string): PromptContent | null {
  const agent = DEFAULT_PROMPTS_CONTENT[agentType as keyof AllPrompts];
  if (!agent) return null;
  return agent[sectionId] || null;
}

// Helper to get all prompts for an agent
export function getAgentPrompts(agentType: string): AgentPrompts | null {
  return DEFAULT_PROMPTS_CONTENT[agentType as keyof AllPrompts] || null;
}
