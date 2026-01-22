// TDD - Section 1: Authentication Mechanisms
// Enhanced to match Google DTS TDD quality (Klaviyo/HubSpot reference)

import { GenerationContext } from '../../agents/base-agent.ts';

export function authenticationPrompt(ctx: GenerationContext): string {
  const { extractedData, platformName, selectedVersion } = ctx;

  return `## 1. Authentication

**REFERENCE FORMAT:** Match Google DTS TDD authentication section (Klaviyo/HubSpot style).

Based on the documentation for "${platformName}" (Version: ${selectedVersion}), document all authentication methods.

Technical Details:
${JSON.stringify(extractedData.technicalDetails?.authentication || {}, null, 2)}

### REQUIRED STRUCTURE:

#### 1.1 Supported Authentication Modes
Document which auth methods ${platformName} supports:
| Mode | Type | Recommendation | Competitor Support |
|------|------|----------------|-------------------|
| API Key | Primary | **Recommended** for DTS | Fivetran: Yes, Airbyte: Yes |
| OAuth 2.0 | Alternative | For public apps | Fivetran: No, Airbyte: No |

**Points to Consider (Discussion Points):**
- We can provide support for both API Key and OAuth
- Competitors (Fivetran, Airbyte) typically only support API Key
- Start with API Key as primary, consider OAuth for future

#### 1.2 API Key Authentication Implementation

**How to Generate API Key in ${platformName}:**
1. Log in to your ${platformName} account
2. Go to account settings and select API keys
3. Click on Create Private API Key
4. Provide the API Key name and select appropriate scopes (for DTS, only read scope is needed)
5. Click Create and copy the generated key

**Key Storage:**
- API Key securely input through DTS UI
- Stored in encrypted secret store (Google Secret Manager)

**Key Prefixes (if applicable):**
| Key Type | Prefix Pattern | Environment | Scopes |
|----------|----------------|-------------|--------|
| Private Key | pk_* or sk_* | Production | Read/Write |
| Test Key | test_* | Sandbox | Read/Write |

#### 1.3 OAuth 2.0 Implementation (If Supported)

**Steps to Set Up OAuth:**

1. **Register Your App:**
   - Go to the ${platformName} Developer Portal and create an app
   - Set up your redirect URI
   - Note: App registration may require approval from ${platformName}

2. **Generate code_challenge and code_verifier (PKCE):**

**Note:** Use DTS framework's built-in PKCE utilities. PKCE is required for public clients.

- code_verifier: 32-byte random value, base64url encoded
- code_challenge: SHA-256 hash of code_verifier, base64url encoded
- code_challenge_method: Always use "S256"

3. **Redirect User to Authorize:**
Use the ACTUAL ${platformName} OAuth authorize endpoint:
\`\`\`
https://[ACTUAL_${platformName.toUpperCase()}_DOMAIN]/oauth/authorize
  ?client_id=YOUR_CLIENT_ID
  &redirect_uri=YOUR_REDIRECT_URI
  &response_type=code
  &scope=[REQUIRED_SCOPES]
  &code_challenge=YOUR_CODE_CHALLENGE
  &code_challenge_method=S256
\`\`\`

4. **Exchange Code for Access Token:**
\`\`\`bash
curl -X POST https://[ACTUAL_${platformName.toUpperCase()}_DOMAIN]/oauth/token \\
  -H "Content-Type: application/x-www-form-urlencoded" \\
  -d "grant_type=authorization_code" \\
  -d "code=AUTH_CODE" \\
  -d "client_id=YOUR_CLIENT_ID" \\
  -d "client_secret=YOUR_CLIENT_SECRET" \\
  -d "redirect_uri=YOUR_REDIRECT_URI" \\
  -d "code_verifier=YOUR_CODE_VERIFIER"
\`\`\`

5. **Token Management:**

### Token Expiry - SOURCE REQUIRED

**CRITICAL:** Token expiry times MUST come from official documentation.

- If the documentation specifies expiry (e.g., "1 hour", "3600 seconds"), use that value
- If documentation says "tokens do not expire" or "long-lived", state that explicitly
- If documentation doesn't mention expiry, write: "Token expiry not documented - verify with API provider"

**DO NOT invent specific expiry times.** Generic assumptions like "typically 1 hour" are hallucinations.

| Token Type | Expiry | Refresh Strategy | Notes |
|------------|--------|------------------|-------|
| Access Token | [FROM DOCS or "Not documented"] | Refresh before expiry | Store in memory |
| Refresh Token | [FROM DOCS or "Not documented"] | Rotate on use | Encrypted storage |

> **Important:** Cite the exact documentation source for any expiry times listed

#### 1.4 Authentication Flow Diagram
\`\`\`mermaid
sequenceDiagram
    participant User
    participant DTS as DTS Connector
    participant Auth as ${platformName} Auth Server
    participant API as ${platformName} API

    rect rgb(240, 248, 255)
        Note over User,DTS: Initial Setup
        User->>DTS: Provide API Key / OAuth credentials
        DTS->>DTS: Store encrypted in Secret Manager
    end

    rect rgb(255, 248, 240)
        Note over DTS,Auth: OAuth Flow (if applicable)
        DTS->>Auth: POST /oauth/token (client_credentials)
        Auth-->>DTS: access_token, refresh_token, expires_in
    end

    rect rgb(240, 255, 240)
        Note over DTS,API: API Calls
        DTS->>API: GET /api/v1/[resource]
        Note right of DTS: Authorization: Bearer <token>
        API-->>DTS: 200 OK + Data
    end

    rect rgb(255, 240, 240)
        Note over DTS,Auth: Token Refresh (before expiry)
        DTS->>Auth: POST /oauth/token (refresh_token)
        Auth-->>DTS: New access_token
    end
\`\`\`

#### 1.5 Authentication Implementation Notes

**Note:** Full implementation uses standard DTS framework patterns. See internal documentation for framework usage.

### Code Examples Guidelines

**INCLUDE:**
- API request/response examples (curl or HTTP)
- Authentication header format
- Token endpoint URLs and required parameters

**DO NOT INCLUDE:**
- Full Java class implementations (use existing DTS framework)
- Token refresh implementations (already in framework)
- HTTP client setup code

**API Key Authentication Example:**
\`\`\`bash
curl -X GET "https://api.${platformName.toLowerCase()}.com/v1/resource" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json"
\`\`\`

**OAuth Token Exchange Example:**
\`\`\`bash
curl -X POST "https://auth.${platformName.toLowerCase()}.com/oauth/token" \\
  -H "Content-Type: application/x-www-form-urlencoded" \\
  -d "grant_type=authorization_code" \\
  -d "code=AUTH_CODE" \\
  -d "client_id=YOUR_CLIENT_ID" \\
  -d "client_secret=YOUR_CLIENT_SECRET" \\
  -d "redirect_uri=YOUR_REDIRECT_URI"
\`\`\`

**Token Response Structure:**
\`\`\`json
{
  "access_token": "eyJhbG...",
  "refresh_token": "def50200...",
  "expires_in": 3600,
  "token_type": "Bearer"
}
\`\`\`

#### 1.6 Common Authentication Errors

| HTTP Status | Error Code | Description | DTS Action | Resolution |
|-------------|------------|-------------|------------|------------|
| 401 | invalid_client | Invalid client credentials | Fail job | Verify client_id and secret |
| 401 | invalid_token | Token expired or revoked | Refresh token | Auto-refresh or re-authenticate |
| 401 | insufficient_scope | Token lacks required scopes | Fail job | Request additional scopes |
| 403 | access_denied | Account lacks permission | Fail job | Contact admin for access |
| 429 | rate_limit_exceeded | Too many auth attempts | Retry with backoff | Implement exponential backoff |

> **Sources:** Cite the actual ${platformName} authentication documentation URLs you referenced (e.g., developer portal, API docs)`;
}
