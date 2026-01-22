// RUD Section 8: Sandbox vs Production Differences
// Key differences between test and production environments

import { GenerationContext } from '../../agents/base-agent.ts';

export function sandboxProductionPrompt(context: GenerationContext): string {
  const { platformName } = context;

  return `
## 8. Sandbox vs Production Differences

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate comprehensive sandbox vs production documentation for **${platformName}** connector.

Write detailed content (400+ words) with platform-specific environment differences.

### Required Content:

#### 8.1 Environment Overview

| Aspect | Sandbox (Test Mode) | Production (Live Mode) |
|--------|---------------------|------------------------|
| Real Transactions | No - simulated | Yes - real money |
| API Keys | Test keys (\`sk_test_*\`) | Live keys (\`sk_live_*\`) |
| Data Persistence | May be cleared periodically | Permanent |
| Payment Processing | Simulated via test cards | Real card networks |
| Webhooks | Test events only | Real events |
| Rate Limits | Same limits apply | Same limits apply |

#### 8.2 API Key Differences

**Test Mode Keys:**
\`\`\`
Secret Key:      sk_test_xxxxxxxxxxxxxxxxxxxx
Publishable Key: pk_test_xxxxxxxxxxxxxxxxxxxx
\`\`\`

**Live Mode Keys:**
\`\`\`
Secret Key:      sk_live_51ABC... (never expose!)
Publishable Key: pk_live_51ABC...
\`\`\`

\`\`\`java
public class EnvironmentConfig {
    public enum Environment {
        SANDBOX, PRODUCTION
    }

    public static boolean isTestKey(String apiKey) {
        return apiKey.contains("_test_");
    }

    public static boolean isLiveKey(String apiKey) {
        return apiKey.contains("_live_");
    }

    public static Environment detectEnvironment(String apiKey) {
        if (isTestKey(apiKey)) return Environment.SANDBOX;
        if (isLiveKey(apiKey)) return Environment.PRODUCTION;
        throw new IllegalArgumentException("Unknown API key format");
    }
}
\`\`\`

#### 8.3 Functional Differences

| Feature | Sandbox | Production | Notes |
|---------|---------|------------|-------|
| Payment Processing | Simulated | Real | Test cards in sandbox |
| Fraud Detection | Limited testing | Full Radar | Test scenarios available |
| Disputes/Chargebacks | Simulated triggers | Real disputes | Use test dispute triggers |
| Payouts | Not processed | Real bank transfers | No actual money in sandbox |
| Webhooks | Test events | Live events | Same event structure |
| 3D Secure | Test scenarios | Real authentication | Test card numbers for 3DS |
| Bank Verification | Simulated | Real Plaid/ACH | Instant verification in test |
| Compliance (KYC) | Skipped | Required | Real identity verification |

#### 8.4 Test Data & Test Cards

**Test Card Numbers:**
| Card Number | Behavior | Use Case |
|-------------|----------|----------|
| 4242424242424242 | Success | Basic successful charge |
| 4000000000000002 | Decline | Generic decline |
| 4000000000009995 | Insufficient funds | Funds error testing |
| 4000002500003155 | 3D Secure required | SCA testing |
| 4000000000000341 | Attach fails | Setup intent failure |

**Test Bank Accounts:**
| Routing | Account | Behavior |
|---------|---------|----------|
| 110000000 | 000123456789 | Success |
| 110000000 | 000111111116 | Failure |

\`\`\`java
public class TestDataValidator {
    private static final Set<String> TEST_CARD_PREFIXES = Set.of(
        "4242424242424242",
        "4000000000000002",
        "4000000000009995"
    );

    /**
     * Warn if test data appears in production
     */
    public void validateNotTestData(String value, Environment env) {
        if (env == Environment.PRODUCTION) {
            for (String testPrefix : TEST_CARD_PREFIXES) {
                if (value.startsWith(testPrefix)) {
                    throw new IllegalStateException(
                        "Test data detected in production environment!");
                }
            }
        }
    }
}
\`\`\`

#### 8.5 Data Availability Differences

| Data Type | Sandbox | Production |
|-----------|---------|------------|
| Historical data | Limited | Full history |
| Event retention | 30 days (same) | 30 days (same) |
| Report availability | Instant | May have delay |
| Connected accounts | Test accounts only | Real accounts |

#### 8.6 Connector Environment Handling

\`\`\`java
public class ConnectorEnvironment {
    private final Environment environment;
    private final String baseUrl;

    public ConnectorEnvironment(String apiKey) {
        this.environment = EnvironmentConfig.detectEnvironment(apiKey);
        this.baseUrl = "https://api.${platformName.toLowerCase()}.com/v1";

        logEnvironment();
    }

    private void logEnvironment() {
        if (environment == Environment.SANDBOX) {
            log.info("Connector initialized in SANDBOX/TEST mode");
            log.info("No real transactions will be processed");
        } else {
            log.warn("Connector initialized in PRODUCTION/LIVE mode");
            log.warn("Real transactions will be processed!");
        }
    }

    /**
     * Environment-specific configuration
     */
    public ConnectorConfig getConfig() {
        return switch (environment) {
            case SANDBOX -> ConnectorConfig.builder()
                .validateTestData(false)
                .allowTestCards(true)
                .strictValidation(false)
                .build();
            case PRODUCTION -> ConnectorConfig.builder()
                .validateTestData(true)  // Warn on test data
                .allowTestCards(false)
                .strictValidation(true)
                .build();
        };
    }
}
\`\`\`

#### 8.7 Environment Switching Checklist

**Before switching to Production:**
- [ ] Replace all test API keys with live keys
- [ ] Update webhook endpoints to production URLs
- [ ] Configure production webhook signing secrets
- [ ] Verify no test card numbers in code/config
- [ ] Set up production monitoring/alerting
- [ ] Review rate limit handling
- [ ] Enable all error notifications
- [ ] Test with live test transactions (small amounts)
- [ ] Verify PCI compliance requirements
- [ ] Document rollback procedure

#### 8.8 Common Issues

| Issue | Environment | Solution |
|-------|-------------|----------|
| "No such customer" | Sandbox | Customer created with live key, querying with test key |
| Test data in production | Production | Clear test data, use only live resources |
| Webhooks not firing | Both | Verify endpoint URL and signing secret |
| Rate limits in testing | Sandbox | Same limits apply - implement backoff |
| Missing historical data | Sandbox | Limited retention - test with recent data |

**IMPORTANT:** Never mix test and live API keys in the same environment. Data created with test keys is completely separate from live data.

> **Sources:** Cite the actual ${platformName} test/sandbox documentation URLs you referenced
`;
}
