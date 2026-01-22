// System Analysis - Section 1: Platform Overview

import { GenerationContext } from '../../agents/base-agent.ts';

export function overviewPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName, selectedVersion, additionalNotes } = ctx;

  return `## 1. Platform Overview

**REFERENCE FORMAT:** Match Google DTS format (HubSpot/Klaviyo reference).

Create a comprehensive platform overview for "${platformName}" (Version: ${selectedVersion}).

EXTRACTED DATA:
- Platform: ${platformName}
- Type: ${extractedData.platformType || 'API/Service'}
- Description: ${extractedData.description || 'A software platform'}
- Key Features: ${JSON.stringify(extractedData.keyFeatures || [])}
- Use Cases: ${JSON.stringify(extractedData.useCases || [])}
${additionalNotes ? `Additional Context: ${additionalNotes}` : ''}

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
IMPORTANT: Customize the diagram based on the actual APIs and capabilities of ${platformName}:
- Use the actual API names from the platform
- Include the actual authentication method (OAuth 2.0, JWT, API Key)
- Show real object names if known

### Diagram Styling Guidelines

For all Mermaid diagrams:
- Use light background colors for readability
- Avoid dark colors where text might be placed
- Ensure sufficient contrast between text and background
- Prefer: light blue (#E6F3FF), light green (#E6FFE6), light yellow (#FFFDE6)
- Avoid: dark blue, dark gray, black backgrounds

\`\`\`mermaid
graph TB
    subgraph "Source: ${platformName}"
        SRC[("${platformName}<br/>Database")]
        API_GW["API Gateway"]
    end
    subgraph "Available APIs"
        REST["REST API<br/>(Real-time)"]
        BULK["Bulk/Batch API<br/>(High Volume)"]
        STREAM["Webhooks/CDC<br/>(Real-time Events)"]
    end
    subgraph "DTS Connector"
        AUTH["OAuth 2.0<br/>Authentication"]
        EXTRACT["Extraction<br/>Engine"]
        TRANSFORM["Schema<br/>Mapping"]
        STATE["State<br/>Management"]
    end
    subgraph "Destination"
        BQ["BigQuery"]
        SF["Snowflake"]
    end
    SRC --> API_GW
    API_GW --> REST
    API_GW --> BULK
    API_GW --> STREAM
    REST --> AUTH
    BULK --> AUTH
    STREAM --> AUTH
    AUTH --> EXTRACT
    EXTRACT --> TRANSFORM
    EXTRACT --> STATE
    TRANSFORM --> BQ
    TRANSFORM --> SF
\`\`\`

### 1.4 Recommended Integration Approach
- Primary integration method
- Secondary/fallback methods
- Decision criteria for choosing approach

### 1.5 Implementation Complexity Assessment

**Note:** Actual timeline estimates require team assessment. This section provides complexity factors only.

| Factor | Complexity | Notes |
|--------|-----------|-------|
| Authentication | Low/Medium/High | Based on auth method complexity |
| API Coverage | Low/Medium/High | Based on number of objects/endpoints |
| Rate Limiting | Low/Medium/High | Based on limit strictness and handling requirements |
| Data Transformation | Low/Medium/High | Based on schema complexity |
| Error Handling | Low/Medium/High | Based on error response variety |

**Complexity Assessment Criteria:**
- **Low:** Standard patterns, well-documented, common auth methods
- **Medium:** Some custom handling needed, multiple object types
- **High:** Complex workflows, undocumented edge cases, strict rate limits

**Writing Guidelines:**
- Be concise - include only information that aids implementation
- Avoid repetition of content covered in other documents
- Focus on platform-specific details, not generic patterns
- Quality over quantity - brief and accurate beats lengthy and vague

> **Sources:** Cite the actual ${platformName} documentation URLs you referenced`;
}
