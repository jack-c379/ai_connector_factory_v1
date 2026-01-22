// RUD Section 1: Authentication Implementation Guide
// Step-by-step guide for implementing authentication

import { GenerationContext } from '../../agents/base-agent.ts';

export function authenticationGuidePrompt(context: GenerationContext): string {
  const { platformName, extractedData } = context;
  const techDetails = extractedData.technicalDetails || {};
  const authMethods = techDetails.authentication?.methods || ['API Key', 'OAuth 2.0'];

  return `
## 1. Authentication Implementation Guide

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate a comprehensive step-by-step authentication implementation guide for **${platformName}** connector development.

Write clear, concise content with platform-specific implementation details.

**Cross-Reference Note:**
Authentication details are documented in System Analysis Section 2.
This section should focus on:
- Implementation-specific details not covered in SA
- Code integration patterns
- DO NOT repeat the OAuth flow diagrams or token lifecycle tables from SA

### Platform Context:
- Platform: ${platformName}
- Available Auth Methods: ${JSON.stringify(authMethods)}
- Technical Details: ${JSON.stringify(techDetails.authentication || {}, null, 2)}

### Required Content:

#### 1.1 Available Authentication Methods
Create a detailed comparison table:

| Method | Prefixes/Format | When to Use | Security Level | Implementation Complexity |
|--------|-----------------|-------------|----------------|---------------------------|
(List ALL available authentication methods with specific details)

#### 1.2 Step-by-Step: API Key Authentication
Provide complete implementation steps:

**Step 1: Obtain API Key**
- Navigate to [specific dashboard location]
- Steps to generate/retrieve the key
- Key types (test vs production, read-only vs full access)

**Step 2: Secure Storage**
- Environment variable naming conventions
- Vault/secret manager integration
- Never expose in client-side code

**Step 3: Use in Requests**

**API Key in Request Header:**
\`\`\`bash
curl -X GET "https://api.${platformName.toLowerCase().replace(/[^a-z]/g, '')}.com/v1/endpoint" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json"
\`\`\`

**Note:** Full implementation uses standard DTS framework patterns.

#### 1.3 Step-by-Step: OAuth 2.0 Authentication (if supported)

**Note:** Full OAuth implementation uses DTS framework patterns. See System Analysis Section 2 for OAuth flow details.

**Step 1: Authorization URL**
\`\`\`
https://auth.${platformName.toLowerCase().replace(/[^a-z]/g, '')}.com/oauth/authorize
  ?response_type=code
  &client_id=YOUR_CLIENT_ID
  &redirect_uri=YOUR_REDIRECT_URI
  &scope=read_write
  &state=RANDOM_STATE
\`\`\`

**Step 2: Token Exchange**
\`\`\`bash
curl -X POST "https://auth.${platformName.toLowerCase().replace(/[^a-z]/g, '')}.com/oauth/token" \\
  -H "Content-Type: application/x-www-form-urlencoded" \\
  -d "grant_type=authorization_code" \\
  -d "code=AUTH_CODE" \\
  -d "client_id=YOUR_CLIENT_ID" \\
  -d "client_secret=YOUR_CLIENT_SECRET" \\
  -d "redirect_uri=YOUR_REDIRECT_URI"
\`\`\`

**Step 3: Token Refresh**
\`\`\`bash
curl -X POST "https://auth.${platformName.toLowerCase().replace(/[^a-z]/g, '')}.com/oauth/token" \\
  -H "Content-Type: application/x-www-form-urlencoded" \\
  -d "grant_type=refresh_token" \\
  -d "refresh_token=YOUR_REFRESH_TOKEN" \\
  -d "client_id=YOUR_CLIENT_ID" \\
  -d "client_secret=YOUR_CLIENT_SECRET"
\`\`\`

#### 1.4 Token Lifecycle Management

| Token Type | Typical Lifetime | Refresh Strategy | Storage Recommendation |
|------------|------------------|------------------|------------------------|
| Access Token | [X hours/indefinite] | [Before expiry/On 401] | Encrypted memory/vault |
| Refresh Token | [X days/indefinite] | [On access refresh] | Encrypted persistent storage |
| API Key | Indefinite until revoked | N/A | Environment variable/vault |

#### 1.5 Authentication Error Handling

| Error | HTTP Code | Cause | Resolution |
|-------|-----------|-------|------------|
| Invalid API Key | 401 | Key is incorrect or revoked | Verify key in dashboard |
| Expired Token | 401 | Access token expired | Use refresh token |
| Invalid Scope | 403 | Token lacks required permissions | Re-authorize with correct scopes |
| Rate Limited | 429 | Too many auth requests | Implement backoff |

#### 1.6 Security Best Practices Checklist

- [ ] API keys stored in environment variables or vault
- [ ] Never log full API keys (mask: sk_****1234)
- [ ] Use HTTPS for all API calls
- [ ] Implement token refresh before expiry
- [ ] Rotate API keys periodically
- [ ] Use minimum required OAuth scopes
- [ ] Validate SSL certificates
- [ ] Implement request signing if required

**IMPORTANT GUIDELINES:**
- Provide ACTUAL endpoint URLs based on ${platformName}'s documentation
- Include REAL examples with masked credentials
- Use curl/HTTP examples for API requests (implementation uses DTS framework)
- Include error handling considerations
- Reference official ${platformName} authentication documentation

> **Sources:** Cite the actual ${platformName} authentication documentation URLs you referenced
`;
}
