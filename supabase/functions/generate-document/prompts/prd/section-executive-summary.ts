// PRD - Section 1: Executive Summary
// Enhanced to match Google DTS PRD quality (HubSpot/Klaviyo reference)

import { GenerationContext } from '../../agents/base-agent.ts';

export function executiveSummaryPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName, selectedVersion, additionalNotes } = ctx;

  return `## 1. Executive Summary

Write a comprehensive executive summary for a DTS (Data Transfer Service) connector PRD for "${platformName}" (Version: ${selectedVersion}).

**REFERENCE QUALITY STANDARD:** This must match Google's internal DTS PRDs (like HubSpot, Klaviyo connectors).

Platform: ${platformName}
Type: ${extractedData.platformType || 'API/Service'}
Description: ${extractedData.description || 'A software platform'}
${additionalNotes ? `Additional Context: ${additionalNotes}` : ''}

### REQUIRED CONTENT STRUCTURE:

#### 1.1 Document Header (Match Google DTS format)
Include at top:
- **Summary:** One-line description (e.g., "Enable seamless data ingestion from ${platformName} to BigQuery via DTS")
- **Author:** [Project Lead Name]
- **Contributors:** [Team Members]
- **Status:** In progress / Under review
- **Created:** [Date]
- **Self Link:** go/dts-prd-${platformName.toLowerCase().replace(/\s+/g, '-')}
- **Visibility:** Need to know

#### 1.2 Useful Documentation Links
Create a curated list of official documentation sources (fill in actual URLs):
| Resource | Link | Purpose |
|----------|------|---------|
| ${platformName} API Overview | (Insert actual ${platformName} API docs URL) | Primary API reference |
| ${platformName} API GitHub | (Insert if available) | Code samples, SDKs |
| Fivetran ${platformName} Docs | (Search for Fivetran's ${platformName} connector docs) | Competitor reference, ERD |
| Airbyte ${platformName} Docs | (Search for Airbyte's ${platformName} connector docs) | Competitor reference, ERD |
| ${platformName} Postman Collections | (Insert if available) | API testing |

#### 1.3 Executive Summary Narrative
Write a detailed paragraph (150-200 words) covering:
- What this connector enables (BigQuery users to analyze ${platformName} data)
- Business use cases (marketing analytics, customer attribution, ROI measurement)
- Why ${platformName} is strategically important
- Key capabilities (incremental ingestion, real-time sync, etc.)

#### 1.4 Market Position & Business Case
**CRITICAL: Include actual market data with sources**

Research and include:
- ${platformName}'s market position (market share percentage if available)
- Revenue figures (if publicly traded or reported)
- Growth trajectory/valuation
- Number of customers/users
- Industry adoption statistics

Example format (from Klaviyo PRD):
> "${platformName} has generated X USD in revenue with a clear growth trajectory resulting in valuation >X USD."
> Source: [Sacra, Backlinko, company reports, etc.]

Include a market position chart reference if data available.

#### 1.5 Business Goals
The primary business goals for developing the ${platformName} DTS connector are to:
1. **Drive BigQuery growth through enhanced data integration:** Expand BigQuery's ecosystem and attract ${platformName} users by offering seamless, comprehensive, and reliable data ingestion
2. **Empower data-driven decision-making:** Provide BigQuery customers with streamlined access to ${platformName} data, facilitating in-depth analysis

#### 1.6 Market Needs
Write 150+ words explaining why businesses need this connector:
- What ${platformName} is used for (CRM, marketing automation, e-commerce, etc.)
- Specific analytics use cases:
  - Analyzing [specific feature] performance
  - Understanding customer engagement
  - Measuring campaign performance
  - Tracking [platform-specific metrics]

#### 1.7 Key Personas
| Persona | Role | Primary Need | Usage Frequency |
|---------|------|--------------|-----------------|
| (Marketing/Financial) Data Analyst | Analyze business data | Fresh, accurate data for dashboards | Daily |
| Data Engineer | Build pipelines | Reliable extraction, schema management | Weekly |
| Business Intelligence | Generate reports | Self-service data access | Daily |
| Platform Admin | Manage connections | Easy configuration, monitoring | Monthly |

> **Reference:** Link to standard persona descriptions

#### 1.8 Scope Overview Diagram
\`\`\`mermaid
mindmap
  root((${platformName} DTS Connector))
    Data Sources
      Core CRM Objects
      Marketing Objects
      Sales Objects
      Custom Objects
      Metadata/Schema
    Sync Capabilities
      Full Refresh
      Incremental (updated_at)
      Delete Detection
      Schema Evolution
    Target Destinations
      BigQuery Tables
      Partitioned Tables
      Streaming Buffer
    Operations
      Cloud Monitoring Integration
      Error Alerting
      Job Scheduling
      Self-service Config
\`\`\`

#### 1.9 Success Criteria Summary Table
| Criterion | Target | Measurement |
|-----------|--------|-------------|
| Object Coverage | All core ${platformName} objects (20+) | Object audit |
| Data Freshness | <15 minute lag | Sync timestamp delta |
| Sync Reliability | >99.5% success rate | Job success ratio |
| API Efficiency | <50% daily quota usage | API call tracking |
| Setup Time | <4 hours to first sync | Onboarding metrics |

> **Sources:** Cite ${platformName} official documentation URL after this section`;
}
