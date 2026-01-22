// Documentation Crawler Service - Multi-page API documentation crawler
// Discovers and crawls related documentation pages for comprehensive extraction

import * as cheerio from 'npm:cheerio@1.0.0';
import { SupabaseClient } from 'npm:@supabase/supabase-js@2.47.12';

interface CrawledPage {
  url: string;
  title: string;
  category: string;
  priority: number;
  content: string;
  sections: Array<{ heading: string; content: string }>;
  codeBlocks: string[];
  tables: string[][];
  links: Array<{ href: string; text: string }>;
}

interface CrawlResult {
  startUrl: string;
  platformName: string;
  totalPages: number;
  pages: CrawledPage[];
  aggregatedContent: AggregatedContent;
  crawlDurationMs: number;
}

interface AggregatedContent {
  allSections: Array<{ category: string; heading: string; content: string }>;
  allCodeBlocks: string[];
  allTables: string[][];
  allEndpoints: string[];
  allObjects: string[];
  authenticationInfo: string;
  rateLimitInfo: string;
  paginationInfo: string;
  errorHandlingInfo: string;
  rawCombinedText: string;
}

// Priority patterns for different documentation categories
const DOC_CATEGORY_PATTERNS: Array<{ category: string; patterns: RegExp[]; priority: number }> = [
  {
    category: 'authentication',
    patterns: [/auth/i, /oauth/i, /api[_-]?key/i, /token/i, /credential/i, /security/i],
    priority: 100,
  },
  {
    category: 'getting_started',
    patterns: [/getting[_-]?started/i, /quickstart/i, /introduction/i, /overview/i, /basics/i],
    priority: 95,
  },
  {
    category: 'api_reference',
    patterns: [/api[_-]?reference/i, /reference/i, /endpoints?/i, /resources?/i],
    priority: 90,
  },
  {
    category: 'objects',
    patterns: [/objects?/i, /entities/i, /models?/i, /schemas?/i, /types?/i],
    priority: 85,
  },
  {
    category: 'rate_limits',
    patterns: [/rate[_-]?limit/i, /throttl/i, /quota/i, /limits?/i],
    priority: 80,
  },
  {
    category: 'pagination',
    patterns: [/pagination/i, /paging/i, /cursor/i, /offset/i],
    priority: 75,
  },
  {
    category: 'errors',
    patterns: [/errors?/i, /error[_-]?codes?/i, /error[_-]?handling/i, /troubleshoot/i],
    priority: 70,
  },
  {
    category: 'webhooks',
    patterns: [/webhooks?/i, /callbacks?/i, /events?/i, /notifications?/i],
    priority: 65,
  },
  {
    category: 'versioning',
    patterns: [/version/i, /changelog/i, /migration/i, /upgrade/i],
    priority: 60,
  },
  {
    category: 'sdk',
    patterns: [/sdk/i, /client[_-]?librar/i, /libraries?/i],
    priority: 55,
  },
];

// Common API object patterns to detect
const API_OBJECT_PATTERNS = [
  /customers?/i, /users?/i, /accounts?/i, /contacts?/i, /companies?/i,
  /orders?/i, /products?/i, /invoices?/i, /payments?/i, /subscriptions?/i,
  /charges?/i, /refunds?/i, /transactions?/i, /events?/i, /webhooks?/i,
  /campaigns?/i, /emails?/i, /messages?/i, /notifications?/i,
  /deals?/i, /opportunities?/i, /leads?/i, /tickets?/i, /tasks?/i,
];

export class DocumentationCrawlerService {
  private supabase: SupabaseClient;
  private maxPages: number;
  private crawledUrls: Set<string>;
  private baseHostname: string;
  private concurrency: number;

  constructor(supabase: SupabaseClient, maxPages = 15, concurrency = 5) {
    this.supabase = supabase;
    this.maxPages = maxPages;
    this.concurrency = concurrency; // Number of parallel page fetches
    this.crawledUrls = new Set();
    this.baseHostname = '';
  }

  /**
   * Crawl documentation starting from a URL - PARALLELIZED
   * Crawls multiple pages concurrently for faster extraction
   */
  async crawlDocumentation(startUrl: string): Promise<CrawlResult> {
    const startTime = Date.now();
    console.log(`[Crawler] Starting PARALLEL multi-page crawl from: ${startUrl} (concurrency: ${this.concurrency})`);

    this.crawledUrls.clear();
    let startUrlObj: URL;
    try {
      startUrlObj = new URL(startUrl);
    } catch (error) {
      console.error(`[Crawler] Invalid start URL: ${startUrl}`);
      return this.emptyResult(startUrl, Date.now() - startTime);
    }
    this.baseHostname = startUrlObj.hostname;

    const pages: CrawledPage[] = [];
    const urlQueue: Array<{ url: string; priority: number; category: string }> = [];
    const pendingUrls = new Set<string>(); // Track URLs being crawled

    // Start with the initial URL
    urlQueue.push({ url: startUrl, priority: 100, category: 'main' });

    // Safety: maximum iterations to prevent infinite loops
    const MAX_ITERATIONS = 100;
    let iterations = 0;

    // Process queue in parallel batches until we hit max pages or run out of URLs
    while ((urlQueue.length > 0 || pendingUrls.size > 0) && pages.length < this.maxPages && iterations < MAX_ITERATIONS) {
      iterations++;

      // Sort by priority
      urlQueue.sort((a, b) => b.priority - a.priority);

      // Get batch of URLs to crawl in parallel (up to concurrency limit)
      const batch: Array<{ url: string; priority: number; category: string }> = [];
      const remainingSlots = this.maxPages - pages.length;
      const batchSize = Math.min(this.concurrency, remainingSlots, urlQueue.length);

      while (batch.length < batchSize && urlQueue.length > 0) {
        const item = urlQueue.shift()!;
        const normalizedUrl = this.normalizeUrl(item.url);

        // Skip if already crawled or currently being crawled
        if (this.crawledUrls.has(normalizedUrl) || pendingUrls.has(normalizedUrl)) {
          continue;
        }

        batch.push(item);
        pendingUrls.add(normalizedUrl);
      }

      if (batch.length === 0) {
        // No URLs to process - this shouldn't happen if logic is correct, but safeguard anyway
        if (pendingUrls.size > 0) {
          await this.delay(100);
        } else {
          // No pending URLs and empty batch means we're done
          break;
        }
        continue;
      }

      console.log(`[Crawler] Parallel crawling ${batch.length} pages (${pages.length}/${this.maxPages} done, iteration ${iterations})`);

      // Crawl all pages in the batch concurrently
      const crawlPromises = batch.map(async ({ url, category }) => {
        try {
          const page = await this.crawlPage(url, category);
          return { url, page, success: true };
        } catch (error) {
          console.error(`[Crawler] Failed to crawl ${url}:`, error instanceof Error ? error.message : 'Unknown error');
          return { url, page: null, success: false };
        }
      });

      // Wait for all pages in batch to complete
      const results = await Promise.all(crawlPromises);

      // Process results and discover new links
      for (const { url, page } of results) {
        const normalizedUrl = this.normalizeUrl(url);
        pendingUrls.delete(normalizedUrl);
        this.crawledUrls.add(normalizedUrl); // Mark as crawled even if failed (to avoid retrying)

        if (page) {
          pages.push(page);

          // Discover new links from this page
          const newLinks = this.discoverLinks(page.links, startUrlObj);
          for (const link of newLinks) {
            const linkNormalized = this.normalizeUrl(link.url);
            if (!this.crawledUrls.has(linkNormalized) && !pendingUrls.has(linkNormalized)) {
              // Check if already in queue
              const alreadyQueued = urlQueue.some(q => this.normalizeUrl(q.url) === linkNormalized);
              if (!alreadyQueued) {
                urlQueue.push(link);
              }
            }
          }
        }
      }

      // Small delay between batches to be respectful to the server
      if (urlQueue.length > 0 && pages.length < this.maxPages) {
        await this.delay(100);
      }
    }

    if (iterations >= MAX_ITERATIONS) {
      console.warn(`[Crawler] Hit max iterations limit (${MAX_ITERATIONS}), stopping crawl`);
    }

    const crawlDurationMs = Date.now() - startTime;
    const avgTimePerPage = pages.length > 0 ? Math.round(crawlDurationMs / pages.length) : 0;
    console.log(`[Crawler] Completed crawling ${pages.length} pages in ${crawlDurationMs}ms (${avgTimePerPage}ms per page avg)`);

    // Handle empty results gracefully
    if (pages.length === 0) {
      console.warn(`[Crawler] No pages were successfully crawled from ${startUrl}`);
      return this.emptyResult(startUrl, crawlDurationMs);
    }

    // Aggregate content from all pages
    const aggregatedContent = this.aggregateContent(pages);

    // Detect platform name
    const platformName = this.detectPlatformName(pages);

    return {
      startUrl,
      platformName,
      totalPages: pages.length,
      pages,
      aggregatedContent,
      crawlDurationMs,
    };
  }

  /**
   * Create an empty result for error cases
   */
  private emptyResult(startUrl: string, crawlDurationMs: number): CrawlResult {
    return {
      startUrl,
      platformName: 'Unknown',
      totalPages: 0,
      pages: [],
      aggregatedContent: {
        allSections: [],
        allCodeBlocks: [],
        allTables: [],
        allEndpoints: [],
        allObjects: [],
        authenticationInfo: '',
        rateLimitInfo: '',
        paginationInfo: '',
        errorHandlingInfo: '',
        rawCombinedText: '',
      },
      crawlDurationMs,
    };
  }

  /**
   * Crawl a single page
   */
  private async crawlPage(url: string, category: string): Promise<CrawledPage | null> {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
        },
        signal: AbortSignal.timeout(15000), // 15 second timeout per page
      });

      if (!response.ok) {
        console.log(`[Crawler] HTTP ${response.status} for ${url}`);
        return null;
      }

      const html = await response.text();
      const $ = cheerio.load(html);

      // Remove unwanted elements
      $('script, style, nav, footer, header, aside, iframe, noscript, .cookie-banner, .popup, .modal, .ad, .advertisement, .sidebar, .toc').remove();

      const title = $('title').text().trim() || $('h1').first().text().trim();

      // Extract sections
      const sections: Array<{ heading: string; content: string }> = [];
      $('h1, h2, h3, h4').each((_i, el) => {
        const heading = $(el).text().trim();
        let content = '';
        let next = $(el).next();
        while (next.length && !['h1', 'h2', 'h3', 'h4'].includes(next.prop('tagName')?.toLowerCase() || '')) {
          content += next.text().trim() + ' ';
          next = next.next();
        }
        if (heading && content.length > 30) {
          sections.push({ heading, content: content.trim().substring(0, 3000) });
        }
      });

      // Extract code blocks
      const codeBlocks: string[] = [];
      $('pre, code').each((_i, el) => {
        const code = $(el).text().trim();
        if (code.length > 30 && code.length < 8000) {
          codeBlocks.push(code);
        }
      });

      // Extract tables
      const tables: string[][] = [];
      $('table').each((_i, table) => {
        const rows: string[] = [];
        $(table).find('tr').each((_j, tr) => {
          const cells: string[] = [];
          $(tr).find('th, td').each((_k, cell) => {
            cells.push($(cell).text().trim());
          });
          if (cells.length > 0) rows.push(cells.join(' | '));
        });
        if (rows.length > 1) tables.push(rows);
      });

      // Extract links
      const links: Array<{ href: string; text: string }> = [];
      $('a[href]').each((_i, el) => {
        const href = $(el).attr('href');
        const text = $(el).text().trim();
        if (text && href && !href.startsWith('#') && !href.startsWith('javascript:') && !href.startsWith('mailto:')) {
          links.push({ text, href });
        }
      });

      // Get main content
      const mainContent = $('main, article, .content, .main-content, #content, #main, .documentation, .doc-content')
        .text()
        .replace(/\s+/g, ' ')
        .trim();

      const bodyText = $('body').text().replace(/\s+/g, ' ').trim();

      // Determine page priority based on content
      const priority = this.calculatePagePriority(url, title, mainContent || bodyText);

      return {
        url,
        title,
        category: this.detectCategory(url, title) || category,
        priority,
        content: (mainContent || bodyText).substring(0, 20000),
        sections: sections.slice(0, 30),
        codeBlocks: codeBlocks.slice(0, 15),
        tables: tables.slice(0, 10),
        links: links.slice(0, 100),
      };
    } catch (error) {
      console.error(`[Crawler] Error crawling ${url}:`, error);
      return null;
    }
  }

  /**
   * Discover and prioritize links from a page
   */
  private discoverLinks(
    links: Array<{ href: string; text: string }>,
    baseUrl: URL
  ): Array<{ url: string; priority: number; category: string }> {
    const discovered: Array<{ url: string; priority: number; category: string }> = [];
    const seenUrls = new Set<string>();

    for (const link of links) {
      try {
        // Resolve relative URLs
        const absoluteUrl = new URL(link.href, baseUrl.origin).href;
        const linkUrl = new URL(absoluteUrl);

        // Only follow links on the same domain or subdomains
        if (!this.isSameDomain(linkUrl.hostname, this.baseHostname)) {
          continue;
        }

        // Skip anchors, duplicates, and non-doc pages
        const normalizedUrl = this.normalizeUrl(absoluteUrl);
        if (seenUrls.has(normalizedUrl)) continue;
        if (this.crawledUrls.has(normalizedUrl)) continue;
        if (this.shouldSkipUrl(absoluteUrl)) continue;

        seenUrls.add(normalizedUrl);

        // Calculate priority based on URL and link text
        const category = this.detectCategory(absoluteUrl, link.text);
        const priority = this.calculateLinkPriority(absoluteUrl, link.text, category);

        if (priority > 20) {
          discovered.push({ url: absoluteUrl, priority, category: category || 'general' });
        }
      } catch {
        // Invalid URL, skip
      }
    }

    return discovered.sort((a, b) => b.priority - a.priority);
  }

  /**
   * Detect the category of a URL/page
   */
  private detectCategory(url: string, text: string): string | null {
    const combined = `${url} ${text}`.toLowerCase();

    for (const { category, patterns } of DOC_CATEGORY_PATTERNS) {
      for (const pattern of patterns) {
        if (pattern.test(combined)) {
          return category;
        }
      }
    }

    return null;
  }

  /**
   * Calculate priority for a link
   */
  private calculateLinkPriority(url: string, text: string, category: string | null): number {
    let priority = 30; // Base priority

    // Boost for known categories
    if (category) {
      const categoryDef = DOC_CATEGORY_PATTERNS.find(c => c.category === category);
      if (categoryDef) {
        priority += categoryDef.priority / 2;
      }
    }

    // Boost for API-related terms
    const combined = `${url} ${text}`.toLowerCase();
    if (/api/i.test(combined)) priority += 20;
    if (/reference/i.test(combined)) priority += 15;
    if (/endpoint/i.test(combined)) priority += 15;
    if (/rest/i.test(combined)) priority += 10;

    // Boost for object names
    for (const pattern of API_OBJECT_PATTERNS) {
      if (pattern.test(combined)) {
        priority += 10;
        break;
      }
    }

    // Penalty for non-doc pages
    if (/blog|news|press|careers|pricing|contact|about|support|community|forum/i.test(url)) {
      priority -= 50;
    }

    return Math.max(0, Math.min(100, priority));
  }

  /**
   * Calculate priority for a crawled page
   */
  private calculatePagePriority(url: string, title: string, content: string): number {
    let priority = 50;

    const combined = `${url} ${title}`.toLowerCase();

    // High priority for API reference pages
    if (/api[_-]?reference|endpoints?|rest[_-]?api/i.test(combined)) priority += 30;
    if (/authentication|oauth|api[_-]?key/i.test(combined)) priority += 25;
    if (/rate[_-]?limit|pagination|errors?/i.test(combined)) priority += 20;

    // Check content for valuable information
    if (content.includes('Authorization') || content.includes('Bearer')) priority += 10;
    if (content.includes('endpoint') || content.includes('Endpoint')) priority += 10;
    if (/\bGET\b|\bPOST\b|\bPUT\b|\bDELETE\b/.test(content)) priority += 15;
    if (/https?:\/\/api\./i.test(content)) priority += 10;

    return Math.min(100, priority);
  }

  /**
   * Aggregate content from multiple crawled pages (public for merge operations)
   */
  aggregateContent(pages: CrawledPage[]): AggregatedContent {
    const allSections: AggregatedContent['allSections'] = [];
    const allCodeBlocks: string[] = [];
    const allTables: string[][] = [];
    const allEndpoints: string[] = [];
    const allObjects: string[] = [];
    let authenticationInfo = '';
    let rateLimitInfo = '';
    let paginationInfo = '';
    let errorHandlingInfo = '';
    const rawTextParts: string[] = [];

    for (const page of pages) {
      // Aggregate sections
      for (const section of page.sections) {
        allSections.push({
          category: page.category,
          heading: section.heading,
          content: section.content,
        });
      }

      // Aggregate code blocks
      allCodeBlocks.push(...page.codeBlocks);

      // Aggregate tables
      allTables.push(...page.tables);

      // Extract endpoints from content
      const endpointMatches = page.content.match(/(?:GET|POST|PUT|PATCH|DELETE)\s+\/[a-zA-Z0-9\/_\-{}:]+/g) || [];
      allEndpoints.push(...endpointMatches);

      // Extract API objects
      for (const pattern of API_OBJECT_PATTERNS) {
        const matches = page.content.match(pattern);
        if (matches) {
          allObjects.push(...matches.map(m => m.toLowerCase()));
        }
      }

      // Collect category-specific content
      if (page.category === 'authentication') {
        authenticationInfo += `\n\n## ${page.title}\n${page.content.substring(0, 5000)}`;
      }
      if (page.category === 'rate_limits') {
        rateLimitInfo += `\n\n## ${page.title}\n${page.content.substring(0, 3000)}`;
      }
      if (page.category === 'pagination') {
        paginationInfo += `\n\n## ${page.title}\n${page.content.substring(0, 3000)}`;
      }
      if (page.category === 'errors') {
        errorHandlingInfo += `\n\n## ${page.title}\n${page.content.substring(0, 3000)}`;
      }

      // Raw text for full context
      rawTextParts.push(`=== ${page.title} (${page.url}) ===\n${page.content.substring(0, 8000)}`);
    }

    return {
      allSections: allSections.slice(0, 100),
      allCodeBlocks: [...new Set(allCodeBlocks)].slice(0, 30),
      allTables: allTables.slice(0, 20),
      allEndpoints: [...new Set(allEndpoints)].slice(0, 100),
      allObjects: [...new Set(allObjects)].slice(0, 50),
      authenticationInfo: authenticationInfo.substring(0, 10000),
      rateLimitInfo: rateLimitInfo.substring(0, 5000),
      paginationInfo: paginationInfo.substring(0, 5000),
      errorHandlingInfo: errorHandlingInfo.substring(0, 5000),
      rawCombinedText: rawTextParts.join('\n\n').substring(0, 80000),
    };
  }

  /**
   * Detect platform name from crawled pages
   */
  private detectPlatformName(pages: CrawledPage[]): string {
    // Look for common patterns in titles
    for (const page of pages) {
      // Try to extract from title like "Stripe API Reference" or "HubSpot Developer Docs"
      const titleMatch = page.title.match(/^([A-Z][a-zA-Z0-9]+)\s+(?:API|Developer|Docs)/);
      if (titleMatch) {
        return titleMatch[1];
      }
    }

    // Extract from hostname
    if (this.baseHostname) {
      const parts = this.baseHostname.replace('www.', '').replace('developer.', '').replace('developers.', '').split('.');
      if (parts.length > 0) {
        return parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
      }
    }

    return 'Unknown Platform';
  }

  /**
   * Check if URL should be skipped
   */
  private shouldSkipUrl(url: string): boolean {
    const skipPatterns = [
      /\.(pdf|zip|png|jpg|jpeg|gif|svg|ico|css|js|woff|ttf)$/i,
      /\/blog\//i,
      /\/news\//i,
      /\/press/i,
      /\/careers/i,
      /\/jobs/i,
      /\/login/i,
      /\/signup/i,
      /\/register/i,
      /\/pricing/i,
      /\/contact/i,
      /\/support\/ticket/i,
      /\/community/i,
      /\/forum/i,
      /\?.*utm_/i,
      /\/search\?/i,
    ];

    return skipPatterns.some(pattern => pattern.test(url));
  }

  /**
   * Check if two hostnames are the same or related
   */
  private isSameDomain(hostname1: string, hostname2: string): boolean {
    const clean1 = hostname1.replace('www.', '').replace('developer.', '').replace('developers.', '').replace('api.', '').replace('docs.', '');
    const clean2 = hostname2.replace('www.', '').replace('developer.', '').replace('developers.', '').replace('api.', '').replace('docs.', '');

    return clean1 === clean2 || clean1.endsWith('.' + clean2) || clean2.endsWith('.' + clean1);
  }

  /**
   * Normalize URL for deduplication
   */
  private normalizeUrl(url: string): string {
    try {
      const urlObj = new URL(url);
      // Remove trailing slash, hash, and common tracking params
      let normalized = urlObj.origin + urlObj.pathname.replace(/\/$/, '');
      return normalized.toLowerCase();
    } catch {
      return url.toLowerCase();
    }
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Build comprehensive extraction prompt using aggregated content
   */
  buildExtractionPrompt(crawlResult: CrawlResult): string {
    const { aggregatedContent, platformName, totalPages } = crawlResult;

    return `You are an expert technical analyst specializing in API documentation analysis.
You have been provided with content crawled from ${totalPages} documentation pages for "${platformName}".

This is COMPREHENSIVE data from multiple pages - use ALL of it to extract accurate information.

=== AUTHENTICATION INFORMATION ===
${aggregatedContent.authenticationInfo || 'No dedicated authentication page found'}

=== RATE LIMIT INFORMATION ===
${aggregatedContent.rateLimitInfo || 'No dedicated rate limit page found'}

=== PAGINATION INFORMATION ===
${aggregatedContent.paginationInfo || 'No dedicated pagination page found'}

=== ERROR HANDLING INFORMATION ===
${aggregatedContent.errorHandlingInfo || 'No dedicated error handling page found'}

=== DISCOVERED ENDPOINTS (${aggregatedContent.allEndpoints.length} found) ===
${aggregatedContent.allEndpoints.slice(0, 50).join('\n')}

=== DISCOVERED API OBJECTS (${aggregatedContent.allObjects.length} found) ===
${[...new Set(aggregatedContent.allObjects)].join(', ')}

=== CODE EXAMPLES (${aggregatedContent.allCodeBlocks.length} found) ===
${aggregatedContent.allCodeBlocks.slice(0, 5).map((c, i) => `Example ${i + 1}:\n${c.substring(0, 500)}`).join('\n\n')}

=== TABLES FOUND (${aggregatedContent.allTables.length}) ===
${aggregatedContent.allTables.slice(0, 3).map((t, i) => `Table ${i + 1}: ${t.slice(0, 3).join(' | ')}`).join('\n')}

=== COMBINED DOCUMENTATION CONTENT ===
${aggregatedContent.rawCombinedText.substring(0, 40000)}

Based on ALL of this information from ${totalPages} documentation pages, extract COMPREHENSIVE technical details into JSON:

{
  "platformName": "${platformName}",
  "platformType": "SaaS/API/CRM/ERP/etc",
  "company": "Parent company name",
  "version": "Current API version",
  "description": "Comprehensive description based on all pages",
  "officialDocsUrl": "Main documentation URL",
  "keyFeatures": ["list 10-15 features discovered"],
  "technicalDetails": {
    "architecture": "REST/GraphQL/SOAP based on actual endpoints found",
    "apis": {
      "restApi": "REST API details",
      "bulkApi": "Bulk API if found",
      "streamingApi": "Webhooks/streaming if found"
    },
    "authentication": {
      "methods": ["All auth methods found in authentication pages"],
      "oauthFlows": ["OAuth flows if documented"],
      "tokenEndpoint": "Actual token endpoint URL",
      "authEndpoint": "Actual auth endpoint URL",
      "apiKeyHeader": "Header name for API key"
    },
    "dataFormats": "JSON/XML based on code examples",
    "pagination": {
      "type": "cursor/offset/page based on pagination docs",
      "defaultPageSize": "from documentation",
      "maxPageSize": "from documentation",
      "cursorParam": "cursor parameter name",
      "limitParam": "limit parameter name"
    },
    "rateLimits": {
      "requestsPerSecond": "from rate limit docs",
      "requestsPerDay": "from rate limit docs",
      "headers": ["rate limit headers found"],
      "retryAfterHeader": "Retry-After header if documented"
    },
    "baseUrl": "Base API URL from endpoints",
    "sdks": ["SDKs mentioned in docs"]
  },
  "apiObjects": ${JSON.stringify(aggregatedContent.allObjects.slice(0, 30))},
  "endpoints": ${JSON.stringify(aggregatedContent.allEndpoints.slice(0, 50))},
  "changeTracking": {
    "incrementalSupport": "based on docs",
    "watermarkField": "updated_at field name if found",
    "deleteDetection": "how deletes are tracked"
  },
  "errorCodes": ["error codes found in error docs"],
  "webhookEvents": ["webhook event types if found"]
}

IMPORTANT:
- Use ACTUAL values from the crawled documentation - do not make up values
- All endpoints should be from the discovered endpoints list
- All objects should be from the discovered objects list
- Authentication details should come from the authentication pages
- Rate limits should come from the rate limit pages`;
  }
}
