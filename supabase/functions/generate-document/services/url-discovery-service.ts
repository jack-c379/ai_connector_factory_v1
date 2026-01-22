// URL Discovery Service - Automatically find API documentation URLs
// Uses AI to analyze pages and discover the best documentation links

import { LlmService } from './llm-service.ts';

interface DiscoveryResult {
  originalUrl: string;
  discoveredUrl: string | null;
  isApiDocumentation: boolean;
  confidence: number; // 0-100
  alternativeUrls: string[];
  message: string;
}

interface PageLinks {
  url: string;
  text: string;
  score: number;
}

// Patterns that indicate API documentation
const API_DOC_PATTERNS = [
  { pattern: /\/api[-_]?(docs|reference|documentation)/i, weight: 100 },
  { pattern: /\/developer[-_]?(docs|guide|reference)/i, weight: 95 },
  { pattern: /\/docs\/api/i, weight: 95 },
  { pattern: /\/reference\/api/i, weight: 90 },
  { pattern: /\/api\/v\d/i, weight: 85 },
  { pattern: /\/rest[-_]?api/i, weight: 85 },
  { pattern: /\/graphql/i, weight: 80 },
  { pattern: /\/openapi|\/swagger/i, weight: 80 },
  { pattern: /\/developer/i, weight: 70 },
  { pattern: /\/docs/i, weight: 60 },
  { pattern: /\/documentation/i, weight: 60 },
  { pattern: /\/reference/i, weight: 55 },
  { pattern: /\/guide/i, weight: 40 },
];

// Patterns that indicate marketing/product pages (negative scores)
const MARKETING_PATTERNS = [
  { pattern: /\/pricing/i, weight: -50 },
  { pattern: /\/features/i, weight: -40 },
  { pattern: /\/about/i, weight: -50 },
  { pattern: /\/blog/i, weight: -50 },
  { pattern: /\/contact/i, weight: -50 },
  { pattern: /\/careers/i, weight: -60 },
  { pattern: /\/press/i, weight: -50 },
  { pattern: /\/news/i, weight: -40 },
  { pattern: /\/customers/i, weight: -40 },
  { pattern: /\/case[-_]?studies/i, weight: -40 },
];

// Link text that indicates API documentation
const API_TEXT_PATTERNS = [
  { pattern: /api\s*(reference|docs|documentation)/i, weight: 50 },
  { pattern: /developer\s*(docs|guide|portal)/i, weight: 45 },
  { pattern: /rest\s*api/i, weight: 40 },
  { pattern: /graphql/i, weight: 35 },
  { pattern: /sdk|client\s*library/i, weight: 30 },
  { pattern: /authentication|oauth/i, weight: 25 },
  { pattern: /endpoints?/i, weight: 25 },
  { pattern: /getting\s*started.*api/i, weight: 30 },
];

export class UrlDiscoveryService {
  private llmService: LlmService;

  constructor(llmService: LlmService) {
    this.llmService = llmService;
  }

  /**
   * Discover the best API documentation URL from a given URL
   */
  async discoverApiDocsUrl(
    targetUrl: string,
    rawContent: { links?: Array<{ href: string; text: string }>; rawText?: string; url?: string }
  ): Promise<DiscoveryResult> {
    console.log('[Discovery] Starting URL discovery for:', targetUrl);

    // Check if the current URL already looks like API docs
    const currentUrlScore = this.scoreUrl(targetUrl, '');
    console.log('[Discovery] Current URL score:', currentUrlScore);

    if (currentUrlScore >= 80) {
      return {
        originalUrl: targetUrl,
        discoveredUrl: null,
        isApiDocumentation: true,
        confidence: currentUrlScore,
        alternativeUrls: [],
        message: 'Current URL appears to be API documentation',
      };
    }

    // Extract and score all links from the page
    const links = rawContent.links || [];
    const baseUrl = new URL(targetUrl);
    const scoredLinks = this.scoreLinks(links, baseUrl);

    console.log('[Discovery] Found', scoredLinks.length, 'potential doc links');

    // If we have high-scoring links, use the best one
    if (scoredLinks.length > 0 && scoredLinks[0].score >= 60) {
      const bestLink = scoredLinks[0];
      console.log('[Discovery] Found high-scoring link:', bestLink.url, 'score:', bestLink.score);

      return {
        originalUrl: targetUrl,
        discoveredUrl: bestLink.url,
        isApiDocumentation: true,
        confidence: bestLink.score,
        alternativeUrls: scoredLinks.slice(1, 4).map(l => l.url),
        message: `Found API documentation at ${bestLink.url}`,
      };
    }

    // Try common developer portal patterns
    const discoveredFromPatterns = await this.tryCommonPatterns(baseUrl);
    if (discoveredFromPatterns) {
      console.log('[Discovery] Found via common patterns:', discoveredFromPatterns);
      return {
        originalUrl: targetUrl,
        discoveredUrl: discoveredFromPatterns,
        isApiDocumentation: true,
        confidence: 70,
        alternativeUrls: scoredLinks.slice(0, 3).map(l => l.url),
        message: `Found developer documentation at ${discoveredFromPatterns}`,
      };
    }

    // Use AI to analyze the page and suggest the best URL
    if (scoredLinks.length > 0) {
      const aiDiscovery = await this.aiDiscoverUrl(targetUrl, scoredLinks, rawContent.rawText || '');
      if (aiDiscovery) {
        return aiDiscovery;
      }
    }

    // No good API docs found
    return {
      originalUrl: targetUrl,
      discoveredUrl: null,
      isApiDocumentation: false,
      confidence: currentUrlScore,
      alternativeUrls: scoredLinks.slice(0, 5).map(l => l.url),
      message: 'Could not find API documentation. This may be a marketing page.',
    };
  }

  /**
   * Score a URL based on how likely it is to be API documentation
   */
  private scoreUrl(url: string, linkText: string): number {
    let score = 0;

    // Score based on URL patterns
    for (const { pattern, weight } of API_DOC_PATTERNS) {
      if (pattern.test(url)) {
        score += weight;
      }
    }

    for (const { pattern, weight } of MARKETING_PATTERNS) {
      if (pattern.test(url)) {
        score += weight; // weight is negative
      }
    }

    // Score based on link text
    for (const { pattern, weight } of API_TEXT_PATTERNS) {
      if (pattern.test(linkText)) {
        score += weight;
      }
    }

    // Normalize to 0-100
    return Math.max(0, Math.min(100, score));
  }

  /**
   * Score all links and return sorted by likelihood of being API docs
   */
  private scoreLinks(
    links: Array<{ href: string; text: string }>,
    baseUrl: URL
  ): PageLinks[] {
    const scored: PageLinks[] = [];
    const seenUrls = new Set<string>();

    for (const link of links) {
      try {
        // Resolve relative URLs
        const absoluteUrl = new URL(link.href, baseUrl.origin).href;

        // Skip external domains, anchors, and duplicates
        const linkUrl = new URL(absoluteUrl);
        if (linkUrl.hostname !== baseUrl.hostname && !linkUrl.hostname.includes(baseUrl.hostname.replace('www.', ''))) {
          continue;
        }
        if (seenUrls.has(absoluteUrl)) continue;
        if (absoluteUrl.includes('#') && absoluteUrl.split('#')[0] === baseUrl.href) continue;

        seenUrls.add(absoluteUrl);

        const score = this.scoreUrl(absoluteUrl, link.text);
        if (score > 20) {
          scored.push({
            url: absoluteUrl,
            text: link.text,
            score,
          });
        }
      } catch {
        // Invalid URL, skip
      }
    }

    return scored.sort((a, b) => b.score - a.score);
  }

  /**
   * Try common developer portal URL patterns
   */
  private async tryCommonPatterns(baseUrl: URL): Promise<string | null> {
    const domain = baseUrl.hostname.replace('www.', '');
    const patterns = [
      `https://developer.${domain}`,
      `https://developers.${domain}`,
      `https://api.${domain}/docs`,
      `https://docs.${domain}/api`,
      `https://${domain}/developer`,
      `https://${domain}/developers`,
      `https://${domain}/api/docs`,
      `https://${domain}/docs/api`,
    ];

    for (const pattern of patterns) {
      try {
        const response = await fetch(pattern, {
          method: 'HEAD',
          redirect: 'follow',
        });

        if (response.ok) {
          return pattern;
        }
      } catch {
        // URL doesn't exist or isn't accessible
      }
    }

    return null;
  }

  /**
   * Use AI to analyze the page and find the best API documentation URL
   */
  private async aiDiscoverUrl(
    originalUrl: string,
    scoredLinks: PageLinks[],
    pageText: string
  ): Promise<DiscoveryResult | null> {
    try {
      const topLinks = scoredLinks.slice(0, 10);
      const prompt = `You are analyzing a webpage to find API documentation links.

Original URL: ${originalUrl}

Top candidate links found on the page:
${topLinks.map((l, i) => `${i + 1}. URL: ${l.url}\n   Text: "${l.text}"\n   Score: ${l.score}`).join('\n\n')}

Page content summary (first 500 chars):
${pageText.substring(0, 500)}

Task: Identify which URL is most likely to lead to API documentation.

Respond in JSON format:
{
  "bestUrl": "the best URL for API docs, or null if none found",
  "confidence": 0-100,
  "reason": "brief explanation"
}`;

      const { content } = await this.llmService.extractWithGroq(prompt, { timeout: 15000 });
      const result = JSON.parse(content.match(/\{[\s\S]*\}/)?.[0] || '{}');

      if (result.bestUrl && result.confidence > 50) {
        return {
          originalUrl,
          discoveredUrl: result.bestUrl,
          isApiDocumentation: true,
          confidence: result.confidence,
          alternativeUrls: topLinks.filter(l => l.url !== result.bestUrl).slice(0, 3).map(l => l.url),
          message: result.reason || 'Found via AI analysis',
        };
      }
    } catch (error) {
      console.error('[Discovery] AI analysis failed:', error);
    }

    return null;
  }

  /**
   * Check if a URL is likely already API documentation
   */
  isLikelyApiDocs(url: string): boolean {
    return this.scoreUrl(url, '') >= 60;
  }
}
