// RUD Section 9: Complete Object & Field Reference
// Comprehensive list of all objects and their fields

import { GenerationContext } from '../../agents/base-agent.ts';

export function completeObjectReferencePrompt(context: GenerationContext): string {
  const { platformName, extractedData } = context;
  const apiObjects = extractedData.apiObjects || [];

  return `
## 9. Complete Object & Field Reference

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate a comprehensive object and field reference for **${platformName}** connector.

Write detailed content (600+ words) with complete field-level documentation.

### Platform Context:
- Known Objects: ${JSON.stringify(apiObjects)}

### Required Content:

#### 9.1 Object Categories

**Core Objects (Tables) - P0 Required:**
| # | Object Name | Endpoint | Description | Record Count (Typical) |
|---|-------------|----------|-------------|------------------------|
| 1 | Customers | /v1/customers | Customer profiles | 10K - 1M |
| 2 | Charges | /v1/charges | Payment transactions | 100K - 10M |
| 3 | Invoices | /v1/invoices | Billing invoices | 10K - 500K |
| 4 | Subscriptions | /v1/subscriptions | Recurring subscriptions | 1K - 100K |
| 5 | Products | /v1/products | Product catalog | 100 - 10K |
| 6 | Prices | /v1/prices | Pricing information | 100 - 10K |
(Continue listing to reach 20+ core objects - this must be comprehensive for Google DTS quality)

**MANDATORY:** Total object count should be 20-50+ for mature platforms.

**Optional Objects (Tables) - P1 Recommended:**
| # | Object Name | Endpoint | Description | Use Case |
|---|-------------|----------|-------------|----------|
(List additional optional objects to reach 20-50+ total)

**Views/Reports:**
| # | View Name | Endpoint | Description | Refresh Frequency |
|---|-----------|----------|-------------|-------------------|
(List available views/reports)

#### 9.2 Detailed Field Reference

**Object: Customers**
| Field Name | API Path | Data Type | BigQuery Type | Nullable | Description |
|------------|----------|-----------|---------------|----------|-------------|
| id | id | string | STRING | No | Unique identifier |
| email | email | string | STRING | Yes | Customer email |
| name | name | string | STRING | Yes | Full name |
| phone | phone | string | STRING | Yes | Phone number |
| created | created | unix_ts | TIMESTAMP | No | Creation timestamp |
| currency | currency | string | STRING | Yes | Default currency |
| balance | balance | integer | INT64 | Yes | Balance in cents |
| delinquent | delinquent | boolean | BOOL | No | Payment overdue flag |
| description | description | string | STRING | Yes | Internal description |
| metadata | metadata | object | JSON | Yes | Custom key-value pairs |
| default_source | default_source | string | STRING | Yes | Default payment source ID |
| address.line1 | address.line1 | string | STRING | Yes | Address line 1 |
| address.line2 | address.line2 | string | STRING | Yes | Address line 2 |
| address.city | address.city | string | STRING | Yes | City |
| address.state | address.state | string | STRING | Yes | State/province |
| address.postal_code | address.postal_code | string | STRING | Yes | Postal code |
| address.country | address.country | string | STRING | Yes | Country code |

**Object: Charges**
| Field Name | API Path | Data Type | BigQuery Type | Nullable | Description |
|------------|----------|-----------|---------------|----------|-------------|
| id | id | string | STRING | No | Unique identifier |
| amount | amount | integer | INT64 | No | Amount in cents |
| amount_captured | amount_captured | integer | INT64 | No | Captured amount |
| amount_refunded | amount_refunded | integer | INT64 | No | Refunded amount |
| currency | currency | string | STRING | No | Three-letter currency code |
| customer | customer | string | STRING | Yes | Customer ID |
| description | description | string | STRING | Yes | Description |
| status | status | enum | STRING | No | succeeded/pending/failed |
| paid | paid | boolean | BOOL | No | Payment successful |
| refunded | refunded | boolean | BOOL | No | Fully refunded |
| disputed | disputed | boolean | BOOL | No | Has active dispute |
| created | created | unix_ts | TIMESTAMP | No | Creation timestamp |
| payment_method | payment_method | string | STRING | Yes | Payment method ID |
| card_brand | payment_method_details.card.brand | string | STRING | Yes | Card brand (visa, mastercard) |
| card_last4 | payment_method_details.card.last4 | string | STRING | Yes | Last 4 digits |
| card_exp_month | payment_method_details.card.exp_month | integer | INT64 | Yes | Expiration month |
| card_exp_year | payment_method_details.card.exp_year | integer | INT64 | Yes | Expiration year |
| failure_code | failure_code | string | STRING | Yes | Failure code if failed |
| failure_message | failure_message | string | STRING | Yes | Failure description |
| metadata | metadata | object | JSON | Yes | Custom metadata |

(Continue with detailed field references for other major objects:
- Invoices
- Subscriptions
- Products
- Prices
- Payment Intents
- Refunds
- Disputes
- Payouts
- Balance Transactions
- Events)

#### 9.3 Enum Values Reference

**Charge Status:**
| Value | Description |
|-------|-------------|
| succeeded | Payment successful |
| pending | Payment processing |
| failed | Payment failed |

**Subscription Status:**
| Value | Description |
|-------|-------------|
| active | Currently active |
| past_due | Payment failed, in retry |
| canceled | Canceled by user/system |
| unpaid | Final payment failed |
| trialing | In trial period |
| incomplete | Initial payment incomplete |
| incomplete_expired | Initial payment expired |

**Invoice Status:**
| Value | Description |
|-------|-------------|
| draft | Not yet finalized |
| open | Awaiting payment |
| paid | Successfully paid |
| void | Voided/canceled |
| uncollectible | Marked uncollectible |

#### 9.4 Relationships Between Objects

\`\`\`
┌─────────────┐       ┌─────────────┐
│  Customers  │───────│ Subscriptions│
└─────────────┘       └─────────────┘
       │                     │
       │                     │
       ▼                     ▼
┌─────────────┐       ┌─────────────┐
│   Charges   │       │  Invoices   │
└─────────────┘       └─────────────┘
       │                     │
       │                     │
       ▼                     ▼
┌─────────────┐       ┌─────────────┐
│   Refunds   │       │Invoice Items│
└─────────────┘       └─────────────┘
\`\`\`

| Parent Object | Child Object | Relationship Field |
|---------------|--------------|-------------------|
| Customers | Charges | customer |
| Customers | Subscriptions | customer |
| Customers | Invoices | customer |
| Charges | Refunds | charge |
| Invoices | Invoice Items | invoice |
| Subscriptions | Subscription Items | subscription |
| Products | Prices | product |

#### 9.5 BigQuery Schema DDL

\`\`\`sql
-- Customers table
CREATE TABLE IF NOT EXISTS \`project.dataset.customers\` (
  id STRING NOT NULL,
  email STRING,
  name STRING,
  phone STRING,
  created TIMESTAMP NOT NULL,
  currency STRING,
  balance INT64,
  delinquent BOOL,
  description STRING,
  metadata JSON,
  address STRUCT<
    line1 STRING,
    line2 STRING,
    city STRING,
    state STRING,
    postal_code STRING,
    country STRING
  >,
  _synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
);

-- Charges table
CREATE TABLE IF NOT EXISTS \`project.dataset.charges\` (
  id STRING NOT NULL,
  amount INT64 NOT NULL,
  amount_captured INT64,
  amount_refunded INT64,
  currency STRING NOT NULL,
  customer STRING,
  description STRING,
  status STRING NOT NULL,
  paid BOOL NOT NULL,
  refunded BOOL,
  disputed BOOL,
  created TIMESTAMP NOT NULL,
  payment_method STRING,
  card_brand STRING,
  card_last4 STRING,
  failure_code STRING,
  failure_message STRING,
  metadata JSON,
  _synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
);
\`\`\`

**IMPORTANT:** Generate field references for ALL major ${platformName} objects based on actual API documentation. Include all commonly used fields with accurate data types and paths.

> **Sources:** Cite the actual ${platformName} API documentation URLs you referenced
`;
}
