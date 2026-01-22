// RUD Section 10: Troubleshooting Guide
// Common issues and their solutions

import { GenerationContext } from '../../agents/base-agent.ts';

export function troubleshootingGuidePrompt(context: GenerationContext): string {
  const { platformName } = context;

  return `
## 10. Troubleshooting Guide

**REFERENCE FORMAT:** Match Google DTS RUD format (HubSpot/Klaviyo reference).

Generate a comprehensive troubleshooting guide for **${platformName}** connector.

Write detailed content (400+ words) with platform-specific troubleshooting scenarios.

### Required Content:

#### 10.1 Common Authentication Issues

| Issue | Symptoms | Cause | Solution |
|-------|----------|-------|----------|
| Invalid API Key | 401 Unauthorized | Wrong or revoked key | Verify key in dashboard, regenerate if needed |
| Expired Token | 401 Token expired | OAuth token expired | Implement token refresh logic |
| Wrong Environment | "No such customer" | Test key with live data | Match key type to environment |
| Missing Permissions | 403 Forbidden | Restricted API key | Use full-access key or add required permissions |
| Key Exposed | Security alert | Key in client code | Rotate key immediately, use server-side |

**Diagnostic Steps:**
\`\`\`java
public class AuthDiagnostics {
    public DiagnosticResult diagnoseAuthIssue(String apiKey, Exception error) {
        // Check key format
        if (!isValidKeyFormat(apiKey)) {
            return DiagnosticResult.error(
                "Invalid API key format",
                "API key should start with sk_test_ or sk_live_"
            );
        }

        // Check environment match
        if (error.getMessage().contains("No such")) {
            boolean isTestKey = apiKey.contains("_test_");
            return DiagnosticResult.warning(
                "Resource not found - possible environment mismatch",
                String.format("You're using a %s key. Make sure the resource " +
                    "was created with a %s key.",
                    isTestKey ? "TEST" : "LIVE",
                    isTestKey ? "TEST" : "LIVE")
            );
        }

        // Check for revoked key
        if (error instanceof UnauthorizedException) {
            return DiagnosticResult.error(
                "API key may be invalid or revoked",
                "1. Check key in ${platformName} Dashboard\\n" +
                "2. Verify key hasn't been rotated\\n" +
                "3. Generate new key if needed"
            );
        }

        return DiagnosticResult.unknown(error.getMessage());
    }
}
\`\`\`

#### 10.2 Common Data Issues

| Issue | Symptoms | Cause | Solution |
|-------|----------|-------|----------|
| Missing Records | Lower count than expected | Pagination not complete | Verify has_more handling |
| Duplicate Records | Same ID appears twice | Retry without idempotency | Dedupe by ID before insert |
| Stale Data | Old values in records | Cache not refreshed | Clear cache, re-sync |
| Schema Mismatch | Type errors in BigQuery | Schema evolution | Update schema, handle nulls |
| Null Values | Unexpected nulls | Optional fields | Handle nulls in transformation |

**Data Validation:**
\`\`\`java
public class DataValidator {
    public ValidationResult validateSyncedData(String objectName,
                                               List<Object> records) {
        List<ValidationIssue> issues = new ArrayList<>();

        // Check for duplicates
        Set<String> ids = new HashSet<>();
        for (Object record : records) {
            String id = extractId(record);
            if (!ids.add(id)) {
                issues.add(new ValidationIssue(
                    ValidationSeverity.ERROR,
                    "Duplicate record ID: " + id
                ));
            }
        }

        // Check for required fields
        for (Object record : records) {
            for (String requiredField : getRequiredFields(objectName)) {
                if (getFieldValue(record, requiredField) == null) {
                    issues.add(new ValidationIssue(
                        ValidationSeverity.WARNING,
                        "Missing required field: " + requiredField +
                        " in record " + extractId(record)
                    ));
                }
            }
        }

        return new ValidationResult(issues);
    }
}
\`\`\`

#### 10.3 Rate Limit Issues

| Issue | Symptoms | Cause | Solution |
|-------|----------|-------|----------|
| 429 Errors | Too Many Requests | Exceeded rate limit | Implement exponential backoff |
| Slow Sync | Takes hours | No parallelization | Add date partitioning |
| Throttled | Intermittent failures | Burst traffic | Add request delays |
| Quota Exhausted | All requests fail | Daily limit hit | Wait for reset or upgrade plan |

**Rate Limit Diagnostics:**
\`\`\`java
public class RateLimitDiagnostics {
    public void diagnoseRateLimitIssue(HttpResponse<?> response) {
        Optional<String> remaining = response.headers()
            .firstValue("X-RateLimit-Remaining");
        Optional<String> resetTime = response.headers()
            .firstValue("X-RateLimit-Reset");

        System.out.println("=== Rate Limit Diagnostics ===");
        System.out.printf("Requests remaining: %s%n",
            remaining.orElse("unknown"));
        System.out.printf("Reset time: %s%n",
            resetTime.map(t -> Instant.ofEpochSecond(Long.parseLong(t)))
                     .map(Instant::toString)
                     .orElse("unknown"));

        if (remaining.isPresent() && Integer.parseInt(remaining.get()) < 10) {
            System.out.println("WARNING: Approaching rate limit!");
            System.out.println("Recommendation: Reduce request frequency or " +
                "implement request batching");
        }
    }
}
\`\`\`

#### 10.4 Connection & Network Issues

| Issue | Symptoms | Cause | Solution |
|-------|----------|-------|----------|
| Connection Timeout | Request hangs | Network issue | Check firewall, increase timeout |
| SSL Errors | Certificate invalid | Proxy/MITM | Verify SSL config, check proxy |
| DNS Failure | Cannot resolve host | DNS issue | Check DNS settings |
| Socket Reset | Connection reset | Server disconnect | Implement retry logic |

**Network Diagnostics:**
\`\`\`bash
# Test API connectivity
curl -v https://api.${platformName.toLowerCase()}.com/v1/customers \\
  -H "Authorization: Bearer sk_test_YOUR_KEY"

# Check DNS resolution
nslookup api.${platformName.toLowerCase()}.com

# Test SSL certificate
openssl s_client -connect api.${platformName.toLowerCase()}.com:443

# Check from Java
java -Djavax.net.debug=ssl -jar connector.jar
\`\`\`

#### 10.5 Sync Job Failures

| Issue | Symptoms | Cause | Solution |
|-------|----------|-------|----------|
| Job Timeout | Exceeds time limit | Large dataset | Use incremental sync |
| Memory Error | OutOfMemoryError | Loading all data | Stream records, batch processing |
| Checkpoint Lost | Restart from beginning | Crash without save | Save checkpoint after each page |
| Partial Sync | Some objects missing | Error mid-sync | Check logs, resume from checkpoint |

**Job Health Checks:**
\`\`\`java
public class JobHealthCheck {
    public HealthStatus checkJobHealth(String jobId) {
        Job job = getJob(jobId);
        List<String> warnings = new ArrayList<>();
        List<String> errors = new ArrayList<>();

        // Check duration
        if (job.getDuration() > Duration.ofHours(4)) {
            warnings.add("Job running longer than expected (>4h)");
        }

        // Check progress
        if (job.getRecordsProcessed() == 0 &&
            job.getDuration().toMinutes() > 5) {
            errors.add("No records processed after 5 minutes");
        }

        // Check error rate
        double errorRate = (double) job.getErrorCount() /
            Math.max(job.getRecordsProcessed(), 1);
        if (errorRate > 0.1) {
            errors.add(String.format("High error rate: %.1f%%", errorRate * 100));
        }

        // Check checkpoint
        if (job.getLastCheckpoint() == null) {
            warnings.add("No checkpoint saved - job cannot be resumed");
        }

        return new HealthStatus(warnings, errors);
    }
}
\`\`\`

#### 10.6 Debugging Tools & Commands

**Enable Debug Logging:**
\`\`\`java
// Set log level to DEBUG
Logger.getLogger("${platformName}Connector").setLevel(Level.DEBUG);

// Enable HTTP wire logging
System.setProperty("jdk.httpclient.HttpClient.log", "all");
\`\`\`

**API Request Testing:**
\`\`\`bash
# Test basic connectivity
curl https://api.${platformName.toLowerCase()}.com/v1/customers?limit=1 \\
  -H "Authorization: Bearer sk_test_YOUR_KEY"

# Test with verbose output
curl -v https://api.${platformName.toLowerCase()}.com/v1/customers?limit=1 \\
  -H "Authorization: Bearer sk_test_YOUR_KEY"

# Test webhook
curl -X POST http://localhost:8080/webhook \\
  -H "Content-Type: application/json" \\
  -d '{"type": "customer.created", "data": {...}}'
\`\`\`

#### 10.7 FAQ

**Q: Why am I seeing "No such customer" errors?**
A: This usually means you're using a test API key to access data created with a live key, or vice versa. Test and live data are completely separate.

**Q: How do I handle deleted records?**
A: ${platformName} doesn't notify of deletions in standard API responses. Options:
1. Use webhooks to catch \`.deleted\` events
2. Periodic full sync to compare and mark missing records
3. Check \`deleted\` flag (some objects support soft delete)

**Q: Why is my sync taking so long?**
A: Common causes:
1. No incremental sync (doing full refresh each time)
2. No pagination parallelization
3. Rate limiting (add backoff)
4. Large page sizes causing memory issues

**Q: How do I test webhook handling?**
A: Use the ${platformName} CLI or Dashboard to send test webhooks:
\`\`\`bash
${platformName.toLowerCase()} trigger customer.created
\`\`\`

**Q: What happens if my job crashes mid-sync?**
A: If checkpointing is implemented, the job resumes from the last saved cursor/timestamp. Without checkpointing, it restarts from the beginning.

#### 10.8 Support Escalation

| Issue Type | First Step | Escalation Path |
|------------|------------|-----------------|
| API errors | Check ${platformName} status page | Contact ${platformName} support |
| Connector bugs | Check connector logs | File GitHub issue |
| Data issues | Validate in ${platformName} Dashboard | Contact data team |
| Performance | Check metrics/monitoring | Contact DevOps |

**Useful Links:**
- ${platformName} Status Page: (Extract actual status page URL from documentation)
- API Documentation: (Extract actual API docs URL from documentation)
- Error Codes: (Extract actual error codes URL from documentation)

> **Sources:** Cite the actual ${platformName} troubleshooting and support documentation URLs you referenced
`;
}
