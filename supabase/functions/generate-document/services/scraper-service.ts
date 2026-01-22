// Scraper Service - URL content extraction with caching

import * as cheerio from 'npm:cheerio@1.0.0';
import { SupabaseClient } from 'npm:@supabase/supabase-js@2.47.12';

interface ScrapedContent {
  url: string;
  title: string;
  metaDescription: string;
  h1: string;
  sections: Array<{
    level: string;
    heading: string;
    content: string;
  }>;
  mainContent: string;
  links: Array<{ text: string; href: string }>;
  tables: string[][];
  codeBlocks: string[];
  rawText: string;
}

export class ScraperService {
  private supabase: SupabaseClient;

  constructor(supabase: SupabaseClient) {
    this.supabase = supabase;
  }

  /**
   * Scrape URL content with caching
   */
  async scrapeUrl(url: string, skipCache = false): Promise<ScrapedContent> {
    // Check cache first (unless skip requested)
    if (!skipCache) {
      const cached = await this.getCachedContent(url);
      if (cached) {
        console.log('Using cached content for:', url);
        return cached;
      }
    }

    // Fetch and extract content
    const content = await this.fetchAndExtract(url);

    // Cache the result
    await this.cacheContent(url, content);

    return content;
  }

  /**
   * Fetch and extract content from URL
   */
  private async fetchAndExtract(url: string): Promise<ScrapedContent> {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const html = await response.text();
      const $ = cheerio.load(html);

      // Remove unwanted elements
      $('script, style, nav, footer, header, aside, iframe, noscript, .cookie-banner, .popup, .modal, .ad, .advertisement').remove();

      // Extract basic info
      const title = $('title').text().trim();
      const metaDescription = $('meta[name="description"]').attr('content') || '';
      const h1 = $('h1').first().text().trim();

      // Extract sections
      const sections: ScrapedContent['sections'] = [];
      $('h1, h2, h3').each((_i, el) => {
        const heading = $(el).text().trim();
        const level = el.tagName?.toLowerCase() || 'h2';
        let content = '';
        let next = $(el).next();
        while (next.length && !['h1', 'h2', 'h3'].includes(next.prop('tagName')?.toLowerCase() || '')) {
          content += next.text().trim() + ' ';
          next = next.next();
        }
        if (heading && content.length > 20) {
          sections.push({ level, heading, content: content.trim().substring(0, 2000) });
        }
      });

      // Extract main content
      const mainContent = $('main, article, .content, .main-content, #content, #main').text().trim();
      const bodyText = $('body').text().replace(/\s+/g, ' ').trim();

      // Extract links
      const links: ScrapedContent['links'] = [];
      $('a[href]').each((_i, el) => {
        const href = $(el).attr('href');
        const text = $(el).text().trim();
        if (text && href && !href.startsWith('#') && !href.startsWith('javascript:')) {
          links.push({ text, href });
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
        if (rows.length > 0) tables.push(rows);
      });

      // Extract code blocks
      const codeBlocks: string[] = [];
      $('pre, code').each((_i, el) => {
        const code = $(el).text().trim();
        if (code.length > 20 && code.length < 5000) {
          codeBlocks.push(code);
        }
      });

      return {
        url,
        title,
        metaDescription,
        h1,
        sections: sections.slice(0, 30),
        mainContent: mainContent.substring(0, 15000) || bodyText.substring(0, 15000),
        links: links.slice(0, 50),
        tables: tables.slice(0, 10),
        codeBlocks: codeBlocks.slice(0, 10),
        rawText: bodyText.substring(0, 25000),
      };
    } catch (error) {
      throw new Error(`Failed to fetch URL: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get cached content from database
   */
  private async getCachedContent(url: string): Promise<ScrapedContent | null> {
    const { data, error } = await this.supabase
      .from('cached_extractions')
      .select('raw_content, expires_at')
      .eq('url', url)
      .single();

    if (error || !data) {
      return null;
    }

    // Check if cache is expired
    if (new Date(data.expires_at) < new Date()) {
      return null;
    }

    return data.raw_content as ScrapedContent;
  }

  /**
   * Cache content to database
   */
  private async cacheContent(url: string, content: ScrapedContent): Promise<void> {
    const { error } = await this.supabase
      .from('cached_extractions')
      .upsert(
        {
          url,
          raw_content: content,
          scraped_at: new Date().toISOString(),
          expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 hours - shorter cache for fresher docs
        },
        { onConflict: 'url_hash' }
      );

    if (error) {
      console.error('Failed to cache content:', error);
    }
  }

  /**
   * Build extraction prompt for Groq
   */
  buildExtractionPrompt(rawContent: ScrapedContent): string {
    return `You are an expert technical analyst specializing in API documentation analysis. Your task is to extract COMPREHENSIVE information from this documentation page.

URL: ${rawContent.url}
Title: ${rawContent.title}
Description: ${rawContent.metaDescription}

SECTIONS FOUND:
${rawContent.sections.map(s => `[${s.level}] ${s.heading}: ${s.content.substring(0, 500)}`).join('\n\n')}

MAIN CONTENT:
${rawContent.mainContent.substring(0, 12000)}

TABLES FOUND: ${rawContent.tables.length}
${rawContent.tables.slice(0, 3).map((t, i) => `Table ${i + 1}: ${JSON.stringify(t.slice(0, 5))}`).join('\n')}

CODE BLOCKS FOUND: ${rawContent.codeBlocks.length}
${rawContent.codeBlocks.slice(0, 2).map((c, i) => `Code ${i + 1}: ${c.substring(0, 200)}`).join('\n')}

LINKS FOUND (relevant ones):
${rawContent.links.filter(l => l.text.toLowerCase().includes('api') || l.text.toLowerCase().includes('doc') || l.text.toLowerCase().includes('reference')).slice(0, 10).map(l => `- ${l.text}: ${l.href}`).join('\n')}

Extract ALL information into this comprehensive JSON format. Be thorough - this data will be used to generate technical documentation.

**CRITICAL RELEVANCE CHECK:** Extract information ONLY about the SPECIFIC platform/product being documented. Do NOT include general information about parent platforms (e.g., for Amazon Redshift, focus on Redshift-specific details, NOT general AWS information).

{
  "platformName": "Official name of the platform/product (e.g., 'Amazon Redshift', 'HubSpot', 'Salesforce')",
  "platformType": "SaaS/API/Database/Library/Framework/Tool/Service/CRM/ERP/DataWarehouse/etc",
  "connectionType": "REST_API/GRAPHQL/JDBC/ODBC/SDK/SOAP - how clients connect to this platform",
  "company": "Parent company name",
  "version": "Current stable version (e.g., v65.0, 2024.1)",
  "description": "Detailed description (2-3 sentences minimum) - MUST be specific to this platform",
  "officialDocsUrl": "URL to official documentation",
  "keyFeatures": ["feature1", "feature2", "...list at least 8-10 features SPECIFIC to this platform"],
  "technicalDetails": {
    "architecture": "REST/GraphQL/SOAP/gRPC/JDBC/SQL - describe the API/connection architecture",
    "apis": {
      "restApi": "REST API details if available",
      "bulkApi": "Bulk/Batch API details if available",
      "streamingApi": "Streaming/Webhook API details if available",
      "graphqlApi": "GraphQL API details if available"
    },
    "jdbcDetails": {
      "driverClass": "JDBC driver class name (e.g., com.amazon.redshift.jdbc.Driver)",
      "connectionString": "JDBC connection string format",
      "driverDownloadUrl": "Where to download the JDBC driver",
      "minimumJavaVersion": "Required Java version"
    },
    "authentication": {
      "methods": ["OAuth 2.0", "JWT", "API Key", "Basic Auth", "IAM", "Username/Password"],
      "oauthFlows": ["authorization_code", "client_credentials", "jwt_bearer"],
      "tokenEndpoint": "Token endpoint URL if found",
      "authEndpoint": "Authorization endpoint URL if found",
      "iamSupport": "IAM authentication details if applicable (e.g., for AWS services)"
    },
    "dataFormats": "JSON/XML/CSV/SQL supported formats",
    "pagination": {
      "type": "cursor/offset/page-based/SQL LIMIT-OFFSET",
      "defaultPageSize": "100",
      "maxPageSize": "2000"
    },
    "rateLimits": {
      "requestsPerSecond": "X requests/second",
      "requestsPerDay": "X requests/day",
      "headers": ["X-RateLimit-Limit", "X-RateLimit-Remaining"],
      "concurrentConnections": "Max concurrent connections if applicable"
    },
    "webhooks": "Webhook support details",
    "baseUrl": "Base API URL or connection endpoint (e.g., https://api.example.com/v1 or cluster.region.redshift.amazonaws.com:5439)",
    "sdks": ["Java", "Python", "Node.js", "...list available SDKs"]
  },
  "pricing": {
    "model": "Subscription/Usage-based/Free tier",
    "tiers": ["Free", "Professional", "Enterprise"],
    "apiLimits": "API limits by tier"
  },
  "useCases": ["use case 1", "use case 2", "...list 5-8 use cases"],
  "targetAudience": "Who uses this platform (developers, enterprises, etc.)",
  "detectedVersions": ["v1", "v2", "...all API versions found"],
  "securityFeatures": {
    "encryption": "TLS 1.2/1.3, at-rest encryption",
    "compliance": ["SOC 2", "GDPR", "HIPAA"],
    "fieldLevelSecurity": "Field-level security support"
  },
  "apiObjects": ["Account", "Contact", "User", "...list ALL API objects/entities found"],
  "endpoints": ["/accounts", "/contacts", "...list ALL endpoints found"],
  "changeTracking": {
    "incrementalSupport": true/false,
    "watermarkField": "updated_at or similar",
    "deleteDetection": "soft delete/deleted items API/none"
  }
}

IMPORTANT:
- Extract ONLY information specific to the target platform - do NOT include general parent platform info
- For databases (Redshift, Snowflake, etc.), focus on JDBC/ODBC connection details, SQL capabilities, and schema information
- For SaaS platforms (HubSpot, Salesforce, etc.), focus on REST API endpoints, authentication, and objects
- Look for API object names, endpoint patterns, table schemas, and technical specifications
- Identify all available API versions or driver versions
- Note any rate limits, authentication requirements, connection limits, and pagination patterns
- If the page contains generic information not specific to the platform, indicate "NOT_FOUND" for fields rather than guessing
- Use null only if information is truly not present`;
  }
}
