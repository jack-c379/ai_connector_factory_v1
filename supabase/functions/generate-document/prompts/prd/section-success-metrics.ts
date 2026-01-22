// PRD - Section 8: Success Metrics & Instrumentation
// Enhanced to match Google DTS PRD format (HubSpot/Klaviyo reference)

import { GenerationContext } from '../../agents/base-agent.ts';

export function successMetricsPrompt(ctx: GenerationContext): string {
  const { platformName } = ctx;

  return `## 8. Success Metrics, Instrumentation & Test Coverage

**REFERENCE FORMAT:** Match Google DTS PRD metrics section exactly (HubSpot/Klaviyo style).

### REQUIRED STRUCTURE:

#### 8.1 Success Metrics Overview
Implementation of ${platformName} Connector success metrics include:

| Metric | Definition | Measurement | Target |
|--------|------------|-------------|--------|
| Number of active ${platformName} connectors | Track the number of users actively using the ${platformName} connector to measure adoption | # of projects using ${platformName} connector at least once in last 30 days | Growth month-over-month |
| Volume of data transferred | Monitor the amount of data being transferred from ${platformName} to BigQuery to assess usage | GiB of data transferred using ${platformName} connector per day/week/month | Increasing trend |
| Data transfer success rate | Measure the percentage of successful data transfers to ensure reliability | Share of successful Data Transfer jobs per day/week/month | >99.5% |
| Sync performance | Track the percentage of syncs that finish within the defined Service Level Objective (SLO) | Share of Data Transfer jobs with SLO above threshold per day/week/month | >95% within SLO |

#### 8.2 Instrumentation and Monitoring
To ensure the successful operation and adoption of the ${platformName} connector, robust instrumentation and monitoring are crucial.

##### Key Metrics (Detailed Definitions):

**Number of Active ${platformName} Connectors:**
- This metric tracks the number of unique projects utilizing the ${platformName} connector within a rolling 30-day window
- Provides insights into connector adoption and user engagement
- **Measurement:** Count the number of distinct projects that have initiated at least one data transfer job using the ${platformName} connector in the past 30 days

**Volume of Data Transferred:**
- Monitoring the volume of data transferred from ${platformName} to BigQuery helps gauge connector usage and potential bottlenecks
- **Measurement:** Track the amount of data (in GiB) transferred per day, week, or month via the ${platformName} connector

**Data Transfer Success Rate:**
- This metric is vital for assessing connector reliability
- Measures the percentage of successful data transfer jobs out of the total attempted transfers
- **Measurement:** Calculate the ratio of successful data transfer jobs to the total number of data transfer jobs per day, week, or month

**SLO Performance:**
- Tracks defined Service Level Objective (SLO) for DTS on the connector level
- **Measurement:** Calculate the share of ${platformName} data transfer jobs with SLO above the threshold per day, week, or month

**API Rate Limit Breaches:**
- Monitor share of API rate limit breached
- Helps proactively identify potential issues and optimize data transfer schedules
- **Measurement:** Track number and share of API limit breaches for the connector's API

**Error Rates:**
- Monitor the frequency and types of errors encountered during data transfer
- Includes authentication errors, API errors, and data validation errors
- **Measurement:** Track error counts and categorize them by type

**Latency:**
- Measure the time taken to transfer data from ${platformName} to BigQuery
- Helps assess the connector's performance and identify potential delays
- **Measurement:** Record the duration of data transfer jobs and calculate average and peak latency

##### Monitoring Approach:

| Component | Implementation | Purpose |
|-----------|----------------|---------|
| Custom Dashboards | Develop custom dashboards to provide a consolidated view of the ${platformName} connector's health and performance | Display key metrics, error rates, and other relevant information |
| PLX Querying | Ensure that all logged metrics are accessible and queryable within PLX | Ad-hoc analysis and reporting |
| Concord Storage | Product usage data should be stored in Concord | Long-term metric storage and trending |
| Automated Alerting | Configure alerts on metric threshold breaches | Proactive incident response |

\`\`\`mermaid
flowchart TB
    subgraph "Monitoring Architecture"
        A[${platformName} Connector] --> B[Metrics Collector]
        B --> C[Cloud Monitoring]
        B --> D[Concord]
        C --> E[Dashboard]
        C --> F[Alerting]
        D --> G[PLX Queries]
        F --> H[PagerDuty/Email]
    end
\`\`\`

#### 8.3 Test Coverage
To guarantee the quality and reliability of the ${platformName} connector, comprehensive test coverage is essential.

##### Testing Strategy:

| Test Type | Purpose | Scope | Coverage Target |
|-----------|---------|-------|-----------------|
| Unit Tests | Focus on testing individual components and functions of the connector in isolation | API interaction logic, data transformation, error handling | >80% code coverage |
| Integration Tests | Verify the interaction between different components of the connector, as well as its integration with ${platformName} APIs and BigQuery | Data flows correctly, connector functions as expected in real-world environment | All API endpoints |
| End-to-End Tests | Simulate complete data transfer scenarios from ${platformName} to BigQuery | Entire process including authentication, data retrieval, transformation, and loading | All user journeys |
| API Contract Tests | Validate the contract between the ${platformName} API and our connector | Handling all responses correctly, changes to ${platformName} API don't break connector | All response types |
| Load & Performance Tests | Evaluate performance under high data volumes | Throughput, latency, resource utilization | Peak expected volume |

##### Test Plan Details:

1. **Unit Tests:**
   - API interaction logic validation
   - Data transformation correctness
   - Error handling and recovery paths
   - Rate limit handling logic

2. **Integration Tests:**
   - ${platformName} API authentication flows
   - BigQuery write operations
   - End-to-end data flow validation
   - Schema mapping verification

3. **End-to-End Tests:**
   - Complete sync scenarios (full and incremental)
   - Error recovery scenarios
   - Multi-object sync coordination
   - Large dataset handling

4. **API Contract Tests:**
   - Response schema validation
   - Error response handling
   - API version compatibility
   - Backward compatibility checks

#### 8.4 Success Criteria by Phase

| Phase | Timeline | Success Criteria | Measurement |
|-------|----------|------------------|-------------|
| Preview | Week 1-4 | Core objects syncing, basic monitoring | Object count, sync success |
| Beta | Week 5-8 | Full object coverage, <30min freshness | Coverage audit, freshness metrics |
| GA | Week 9-12 | 99.5% reliability, full documentation | SLA report, docs complete |
| Post-GA | Ongoing | Growing adoption, <1% error rate | Adoption metrics, error rates |

#### 8.5 DDL Change Handling Requirements

The connector must handle schema changes (DDL) from ${platformName} gracefully:

| Change Type | Detection Method | Handling Strategy | User Impact |
|-------------|------------------|-------------------|-------------|
| Column Added | Compare with cached schema | Auto-add column to BigQuery, backfill NULL for historical rows | None - automatic |
| Column Deleted/Removed | Missing in API response | Keep column in BigQuery, backfill NULL for new rows | None - automatic |
| Column Renamed | Cannot be auto-detected | Treat as delete + add (old column NULL, new column added) | Manual mapping may be needed |
| Column Type Changed | Type mismatch | Pause sync, alert user, require manual intervention | Sync paused until resolved |
| New Required Field | Validation fails | Add with default/NULL value | None if handled |
| Object Deleted | 404/Gone response | Mark records as deleted, preserve history | None - automatic |

**DDL Change Response Workflow:**
\`\`\`mermaid
flowchart TD
    A[Detect Schema Change] --> B{Change Type}
    B -->|Column Added| C[Auto-add to BQ schema]
    B -->|Column Removed| D[Keep column, NULL new rows]
    B -->|Type Changed| E[Pause sync]
    B -->|Object Deleted| F[Mark deleted]

    C --> G[Continue Sync]
    D --> G
    E --> H[Alert User]
    H --> I{User Action}
    I -->|Approve| J[Apply migration]
    I -->|Reject| K[Rollback]
    J --> G
    F --> G
\`\`\`

**Critical DDL Handling Rules:**
1. **Never lose data** - All schema changes should preserve existing data
2. **Automatic where safe** - Column additions and removals should be automatic
3. **Pause for dangerous changes** - Type changes require user approval
4. **Audit all changes** - Log all schema modifications with timestamps

#### 8.6 Success Metric Formulas

| Metric | Formula | Calculation Example |
|--------|---------|---------------------|
| Active Connectors | \`COUNT(DISTINCT project_id) WHERE last_sync_time > NOW() - 30 days\` | 150 active projects |
| Data Transfer Success Rate | \`(successful_jobs / total_jobs) * 100\` | (9,850 / 10,000) * 100 = 98.5% |
| SLO Performance | \`(jobs_within_slo / total_jobs) * 100\` | (9,500 / 10,000) * 100 = 95% |
| Average Latency | \`AVG(job_end_time - job_start_time)\` | 45 seconds average |
| Error Rate by Type | \`(error_count_by_type / total_errors) * 100\` | Auth: 30%, Rate Limit: 50%, Other: 20% |
| Data Volume | \`SUM(bytes_transferred) / (1024^3)\` | 2.5 TiB per month |

> **Sources:** Cite internal DTS documentation and ${platformName} API monitoring documentation`;
}
