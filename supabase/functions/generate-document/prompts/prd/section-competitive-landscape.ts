// PRD - Section 4: Competitive Landscape
// Comparison with existing connectors (Fivetran, Airbyte, Weld, CData)

import { GenerationContext } from '../../agents/base-agent.ts';

export function competitiveLandscapePrompt(ctx: GenerationContext): string {
  const { platformName } = ctx;

  return `## 4. Competitive Landscape

**REFERENCE FORMAT:** Match Google DTS PRD format (HubSpot/Klaviyo reference).

Analyze the competitive landscape for "${platformName}" data integration connectors.

**CRITICAL REQUIREMENT:** This section MUST contain real, researched data about competitor connectors. Do not use placeholder values.

Write clear, concise content including:

### 4.1 Existing Connector Solutions

**MANDATORY RESEARCH:** Check each vendor's documentation for their ${platformName} connector:
- Fivetran: https://fivetran.com/docs/connectors
- Airbyte: https://docs.airbyte.com/integrations
- Weld: https://weld.app/integrations
- Stitch: https://www.stitchdata.com/integrations
- CData: https://www.cdata.com/drivers

| Vendor | Connector Available | Objects Supported | Sync Modes | Last Updated | Documentation URL |
|--------|---------------------|-------------------|------------|--------------|-------------------|
| **Fivetran** | Yes/No | List specific objects | Full/Incremental | Date | Link to docs |
| **Airbyte** | Yes/No | List specific objects | Full/Incremental | Date | Link to docs |
| **Weld** | Yes/No | List specific objects | Full/Incremental | Date | Link to docs |
| **Stitch** | Yes/No | List specific objects | Full/Incremental | Date | Link to docs |
| **CData** | Yes/No | List specific objects | Full/Incremental | Date | Link to docs |

**IMPORTANT:** For each vendor with a ${platformName} connector, list the ACTUAL objects they support (e.g., "Contacts, Companies, Deals, Products, Activities").

### 4.2 Feature Comparison Matrix

**MANDATORY:** Fill in actual capabilities from vendor documentation. Do not leave "?" placeholders.

| Feature | DTS (Proposed) | Fivetran | Airbyte | Weld | Stitch |
|---------|----------------|----------|---------|------|--------|
| **Object Coverage** ||||||
| Core Objects | 20-50+ | Research | Research | Research | Research |
| Custom Objects | Yes | Research | Research | Research | Research |
| Historical Data | Yes | Research | Research | Research | Research |
| **Sync Capabilities** ||||||
| Full Refresh | Yes | Research | Research | Research | Research |
| Incremental | Yes | Research | Research | Research | Research |
| Delete Detection | Yes | Research | Research | Research | Research |
| Real-time/CDC | Depends | Research | Research | Research | Research |
| **Authentication** ||||||
| API Key | Yes | Research | Research | Research | Research |
| OAuth 2.0 | Yes | Research | Research | Research | Research |
| **Reliability** ||||||
| Error Recovery | Automatic | Research | Research | Research | Research |
| Rate Limit Handling | Proactive | Research | Research | Research | Research |
| Schema Evolution | Auto-detect | Research | Research | Research | Research |
| **Integration** ||||||
| BigQuery Native | Yes | Via Destination | Via Destination | Via Destination | Via Destination |
| Cloud Console | Yes | Separate UI | Separate UI | Separate UI | Separate UI |
| Cloud Monitoring | Yes | Research | Research | Research | Research |

**Feature Parity Analysis:** After completing research, identify where DTS needs to achieve feature parity with competitors.

### 4.3 Competitive Advantages

**Why Choose DTS ${platformName} Connector:**

| Advantage | Description | Business Value |
|-----------|-------------|----------------|
| Native BigQuery Integration | Direct pipeline to BigQuery | No intermediate storage costs |
| Google Cloud Console | Single pane of glass | Unified management |
| Cloud Monitoring Integration | Native alerting & dashboards | Operational efficiency |
| Enterprise SLA | Google Cloud SLA applies | Enterprise reliability |
| Cost Efficiency | Pay per data volume | Predictable costs |
| Security | VPC-SC, IAM integration | Enterprise security |

### 4.4 Competitive Gap Analysis

| Capability | Competitor Has | DTS Will Have | Gap |
|------------|----------------|---------------|-----|
| (Research competitor features and identify gaps to close) |

### 4.5 Market Positioning

\`\`\`mermaid
quadrantChart
    title Connector Positioning Matrix
    x-axis Low Feature Coverage --> High Feature Coverage
    y-axis Low Integration Depth --> High Integration Depth
    quadrant-1 Leaders
    quadrant-2 Feature Rich
    quadrant-3 Basic
    quadrant-4 Integrated

    Fivetran: [0.8, 0.5]
    Airbyte: [0.7, 0.4]
    Stitch: [0.5, 0.4]
    DTS Connector: [0.8, 0.9]
\`\`\`

### 4.6 Pricing Comparison

| Vendor | Pricing Model | Estimated Cost (1M rows/month) |
|--------|---------------|--------------------------------|
| Fivetran | Per row | Research pricing |
| Airbyte Cloud | Per row | Research pricing |
| Stitch | Per row | Research pricing |
| DTS | Per data volume | Calculate from BQ pricing |

### 4.7 Recommended Differentiation Strategy

Based on competitive analysis, focus on:
1. **Object coverage parity** - Match or exceed competitor object counts
2. **Native integration depth** - Leverage BigQuery native features
3. **Enterprise features** - IAM, VPC-SC, audit logging
4. **Operational excellence** - Cloud Monitoring integration

> **Sources:** Cite the actual connector documentation URLs from Fivetran, Airbyte, and other vendors`;
}
