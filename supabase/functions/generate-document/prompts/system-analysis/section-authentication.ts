// System Analysis - Section 2: Authentication

import { GenerationContext } from '../../agents/base-agent.ts';

export function authenticationPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName, selectedVersion } = ctx;

  return `Document comprehensive authentication methods for "${platformName}" (Version: ${selectedVersion}).

Technical Details:
${JSON.stringify(extractedData.technicalDetails || {}, null, 2)}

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

**Diagram Styling:** Use light background colors (#E6F3FF, #E6FFE6, #FFFDE6) for readability. Avoid dark backgrounds.

\`\`\`mermaid
sequenceDiagram
    participant App as Connector App
    participant Auth as Auth Server
    participant API as ${platformName} API

    App->>Auth: 1. Request Authorization
    Auth-->>App: 2. Authorization Code
    App->>Auth: 3. Exchange Code for Token
    Auth-->>App: 4. Access Token + Refresh Token
    App->>API: 5. API Request with Bearer Token
    API-->>App: 6. API Response
    Note over App,API: Token Refresh Flow
    App->>Auth: 7. Refresh Token Request
    Auth-->>App: 8. New Access Token
\`\`\`

### 2.3 Token Lifecycle Management
| Token Type | Lifetime | Refresh Strategy | Storage Recommendation |
|------------|----------|------------------|----------------------|
| Access Token | X hours | Before expiry | Secure memory/vault |
| Refresh Token | X days | On access token refresh | Encrypted storage |

### 2.4 Authentication Implementation Notes
> **Note:** Detailed Java implementation code for authentication is provided in the Technical Design Document (TDD) Section 1.
> This section focuses on documenting the authentication requirements and specifications.

**Key Implementation Considerations:**
- OAuth token endpoint URL and required parameters
- Request/response format requirements
- Token storage and security requirements
- Error handling for authentication failures

### 2.5 Security Best Practices - Least Privilege

**IAM/Permission Recommendations:**
- Request only the minimum permissions needed for data extraction
- Avoid broad permissions like "all tables" or "admin access"
- Document specific resources that need access (e.g., specific table names)
- Prefer read-only permissions for data extraction connectors

**General Security:**
- Token storage: Use encrypted vault/secret manager
- Rotation policies: Follow platform-recommended rotation intervals
- Scope minimization: Request only required OAuth scopes
- Audit logging: Log all authentication events

### 2.6 Common Authentication Errors
| Error Code | Description | Resolution |
|------------|-------------|------------|
(List 5-8 common errors)

**Writing Guidelines:**
- Be concise - include only information that aids implementation
- Avoid repetition of content covered in other documents
- Focus on platform-specific details, not generic patterns
- Only include authentication methods that are explicitly documented for ${platformName}
- Do NOT include generic auth methods (e.g., Basic Auth, SAML) unless they are documented

> **Sources:** Cite the actual ${platformName} authentication documentation URLs you referenced`;
}
