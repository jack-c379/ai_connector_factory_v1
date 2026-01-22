// Java Generator Service - Generates platform-specific Java code from templates
// Uses extracted data to fill template placeholders and create realistic examples

import { LlmService } from './llm-service.ts';

// Template placeholders
interface JavaGenerationParams {
  // Platform info
  PLATFORM_NAME: string;
  PLATFORM_NAME_LOWER: string;
  PLATFORM_NAME_UPPER: string;

  // API configuration
  BASE_URL: string;
  API_VERSION: string;

  // Authentication
  AUTH_TYPE: 'oauth2' | 'api_key' | 'basic' | 'bearer';
  TOKEN_ENDPOINT?: string;
  AUTH_ENDPOINT?: string;
  SCOPES?: string[];

  // Rate limits
  REQUESTS_PER_SECOND: string;
  REQUESTS_PER_DAY?: string;
  RATE_LIMIT_HEADERS: string[];

  // Pagination
  PAGINATION_TYPE: 'cursor' | 'offset' | 'page' | 'token';
  CURSOR_FIELD?: string;
  DEFAULT_PAGE_SIZE: string;
  MAX_PAGE_SIZE?: string;

  // Data formats
  DATE_FORMAT: string;
  TIMESTAMP_FORMAT: string;

  // API objects
  API_OBJECTS: string[];
}

// Template names
type TemplateName =
  | 'base-client'
  | 'oauth-client'
  | 'paginator'
  | 'error-handler'
  | 'rate-limiter'
  | 'batch-processor'
  | 'token-manager';

export class JavaGeneratorService {
  private llmService: LlmService;
  private templates: Map<TemplateName, string>;

  constructor(llmService: LlmService) {
    this.llmService = llmService;
    this.templates = new Map();
  }

  /**
   * Extract Java generation parameters from extracted data
   */
  extractParams(extractedData: Record<string, unknown>): JavaGenerationParams {
    const tech = (extractedData.technicalDetails || {}) as Record<string, unknown>;
    const auth = (tech.authentication || {}) as Record<string, unknown>;
    const pagination = (tech.pagination || {}) as Record<string, unknown>;
    const rateLimits = (tech.rateLimits || {}) as Record<string, unknown>;

    // Determine platform name
    const platformName = this.normalizePlatformName(
      (extractedData.platformName as string) || 'Platform'
    );

    // Determine auth type
    const authMethods = (auth.methods || []) as string[];
    const authType = this.determineAuthType(authMethods);

    // Determine pagination type
    const paginationType = this.determinePaginationType(
      (pagination.type as string) || ''
    );

    return {
      PLATFORM_NAME: platformName,
      PLATFORM_NAME_LOWER: platformName.toLowerCase(),
      PLATFORM_NAME_UPPER: platformName.toUpperCase(),

      BASE_URL: (tech.baseUrl as string) || 'https://api.example.com',
      API_VERSION: (extractedData.version as string) || 'v1',

      AUTH_TYPE: authType,
      TOKEN_ENDPOINT: auth.tokenEndpoint as string,
      AUTH_ENDPOINT: auth.authEndpoint as string,
      SCOPES: auth.oauthFlows as string[],

      REQUESTS_PER_SECOND: (rateLimits.requestsPerSecond as string) || '10',
      REQUESTS_PER_DAY: rateLimits.requestsPerDay as string,
      RATE_LIMIT_HEADERS: (rateLimits.headers as string[]) || [
        'X-RateLimit-Limit',
        'X-RateLimit-Remaining',
        'X-RateLimit-Reset',
      ],

      PAGINATION_TYPE: paginationType,
      CURSOR_FIELD: this.determineCursorField(pagination),
      DEFAULT_PAGE_SIZE: (pagination.defaultPageSize as string) || '100',
      MAX_PAGE_SIZE: pagination.maxPageSize as string,

      DATE_FORMAT: 'yyyy-MM-dd',
      TIMESTAMP_FORMAT: "yyyy-MM-dd'T'HH:mm:ss.SSSZ",

      API_OBJECTS: (extractedData.apiObjects as string[]) || [],
    };
  }

  /**
   * Normalize platform name for Java class naming
   */
  private normalizePlatformName(name: string): string {
    // Remove special characters, capitalize properly
    return name
      .replace(/[^a-zA-Z0-9\s]/g, '')
      .split(/\s+/)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join('');
  }

  /**
   * Determine authentication type from methods list
   */
  private determineAuthType(methods: string[]): JavaGenerationParams['AUTH_TYPE'] {
    const methodsLower = methods.map((m) => m.toLowerCase());

    if (methodsLower.some((m) => m.includes('oauth'))) {
      return 'oauth2';
    }
    if (methodsLower.some((m) => m.includes('api_key') || m.includes('apikey'))) {
      return 'api_key';
    }
    if (methodsLower.some((m) => m.includes('basic'))) {
      return 'basic';
    }
    return 'bearer';
  }

  /**
   * Determine pagination type
   */
  private determinePaginationType(type: string): JavaGenerationParams['PAGINATION_TYPE'] {
    const typeLower = type.toLowerCase();

    if (typeLower.includes('cursor')) return 'cursor';
    if (typeLower.includes('offset')) return 'offset';
    if (typeLower.includes('token')) return 'token';
    return 'page';
  }

  /**
   * Determine cursor field name
   */
  private determineCursorField(pagination: Record<string, unknown>): string {
    if (pagination.cursorField) return pagination.cursorField as string;
    if (pagination.type?.toString().toLowerCase().includes('cursor')) {
      return 'nextCursor';
    }
    return 'offset';
  }

  /**
   * Process a template with parameters
   */
  processTemplate(template: string, params: JavaGenerationParams): string {
    let processed = template;

    // Replace all ${PLACEHOLDER} patterns
    for (const [key, value] of Object.entries(params)) {
      const placeholder = '${' + key + '}';
      const replacement = Array.isArray(value) ? value.join(', ') : String(value || '');
      processed = processed.split(placeholder).join(replacement);
    }

    return processed;
  }

  /**
   * Generate Java code example for a specific template
   */
  async generateFromTemplate(
    templateName: TemplateName,
    params: JavaGenerationParams
  ): Promise<string> {
    // Get template content
    const template = await this.loadTemplate(templateName);

    // Process static placeholders
    let code = this.processTemplate(template, params);

    // Check for dynamic generation markers
    const dynamicMarkers = code.match(/\$\{GENERATE:([^}]+)\}/g);

    if (dynamicMarkers) {
      for (const marker of dynamicMarkers) {
        const instruction = marker.slice(11, -1); // Remove ${GENERATE: and }
        const generated = await this.generateDynamicSection(instruction, params);
        code = code.replace(marker, generated);
      }
    }

    return code;
  }

  /**
   * Load a template from the templates directory
   */
  private async loadTemplate(name: TemplateName): Promise<string> {
    // Check cache first
    if (this.templates.has(name)) {
      return this.templates.get(name)!;
    }

    // In Deno edge function, we need to read from the file system
    try {
      const templatePath = `./templates/java/${name}.java`;
      const content = await Deno.readTextFile(templatePath);
      this.templates.set(name, content);
      return content;
    } catch {
      // Return a placeholder if template not found
      console.warn(`Template ${name} not found, using fallback`);
      return `// Template ${name} not available\n// Generated placeholder`;
    }
  }

  /**
   * Generate dynamic content using LLM
   */
  private async generateDynamicSection(
    instruction: string,
    params: JavaGenerationParams
  ): Promise<string> {
    const prompt = `Generate Java code for: ${instruction}

Context:
- Platform: ${params.PLATFORM_NAME}
- Base URL: ${params.BASE_URL}
- Auth Type: ${params.AUTH_TYPE}
- Pagination: ${params.PAGINATION_TYPE}

Requirements:
- Production-quality Java 11+ code
- Follow DTS connector patterns
- Include proper error handling
- Use Jackson for JSON

Return ONLY the Java code, no markdown or explanation.`;

    try {
      const { content } = await this.llmService.generateSection(
        prompt,
        params as unknown as Record<string, unknown>,
        { maxTokens: 2000 }
      );

      // Clean up any markdown fencing
      return content
        .replace(/```java\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
    } catch (error) {
      console.error('Dynamic generation failed:', error);
      return `// Dynamic generation failed: ${instruction}`;
    }
  }

  /**
   * Generate a model class for an API object
   */
  async generateModelClass(
    objectName: string,
    params: JavaGenerationParams,
    fields?: Array<{ name: string; type: string; description?: string }>
  ): Promise<string> {
    const className = this.normalizeClassName(objectName);

    // If no fields provided, generate with LLM
    if (!fields || fields.length === 0) {
      return this.generateModelWithLlm(className, objectName, params);
    }

    // Generate from provided fields
    const fieldDeclarations = fields
      .map((f) => {
        const javaType = this.mapToJavaType(f.type);
        return `    private ${javaType} ${this.toCamelCase(f.name)};`;
      })
      .join('\n');

    const gettersSetters = fields
      .map((f) => {
        const javaType = this.mapToJavaType(f.type);
        const fieldName = this.toCamelCase(f.name);
        const methodName = fieldName.charAt(0).toUpperCase() + fieldName.slice(1);
        return `
    public ${javaType} get${methodName}() {
        return ${fieldName};
    }

    public void set${methodName}(${javaType} ${fieldName}) {
        this.${fieldName} = ${fieldName};
    }`;
      })
      .join('\n');

    return `/**
 * ${objectName} model for ${params.PLATFORM_NAME} API.
 */
package com.dts.connector.${params.PLATFORM_NAME_LOWER}.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

@JsonIgnoreProperties(ignoreUnknown = true)
public class ${className} {

${fieldDeclarations}
${gettersSetters}
}`;
  }

  /**
   * Generate model class using LLM
   */
  private async generateModelWithLlm(
    className: string,
    objectName: string,
    params: JavaGenerationParams
  ): Promise<string> {
    const prompt = `Generate a Java model class for "${objectName}" from ${params.PLATFORM_NAME} API.

Requirements:
- Class name: ${className}
- Package: com.dts.connector.${params.PLATFORM_NAME_LOWER}.model
- Use Jackson annotations (@JsonProperty, @JsonIgnoreProperties)
- Include typical fields for this type of API object
- Add getters/setters
- Production-quality code

Return ONLY the Java code.`;

    const { content } = await this.llmService.generateSection(
      prompt,
      params as unknown as Record<string, unknown>,
      { maxTokens: 2000 }
    );

    return content
      .replace(/```java\n?/g, '')
      .replace(/```\n?/g, '')
      .trim();
  }

  /**
   * Normalize class name for Java
   */
  private normalizeClassName(name: string): string {
    return name
      .replace(/[^a-zA-Z0-9_]/g, '')
      .split(/[_\s]+/)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join('');
  }

  /**
   * Convert to camelCase
   */
  private toCamelCase(name: string): string {
    const normalized = name
      .replace(/[^a-zA-Z0-9_]/g, '_')
      .split(/_+/)
      .filter((s) => s.length > 0);

    if (normalized.length === 0) return 'value';

    return (
      normalized[0].toLowerCase() +
      normalized
        .slice(1)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join('')
    );
  }

  /**
   * Map API types to Java types
   */
  private mapToJavaType(apiType: string): string {
    const typeLower = apiType.toLowerCase();

    if (typeLower.includes('string') || typeLower.includes('text')) return 'String';
    if (typeLower.includes('int') || typeLower.includes('integer')) return 'Integer';
    if (typeLower.includes('long')) return 'Long';
    if (typeLower.includes('float') || typeLower.includes('double') || typeLower.includes('decimal')) {
      return 'Double';
    }
    if (typeLower.includes('bool')) return 'Boolean';
    if (typeLower.includes('date') && typeLower.includes('time')) return 'Instant';
    if (typeLower.includes('date')) return 'LocalDate';
    if (typeLower.includes('time')) return 'LocalTime';
    if (typeLower.includes('array') || typeLower.includes('list')) return 'List<Object>';
    if (typeLower.includes('object') || typeLower.includes('map')) return 'Map<String, Object>';

    return 'Object';
  }

  /**
   * Validate Java code syntax (basic validation)
   */
  validateSyntax(code: string): { isValid: boolean; issues: string[] } {
    const issues: string[] = [];

    // Check brace balance
    const openBraces = (code.match(/{/g) || []).length;
    const closeBraces = (code.match(/}/g) || []).length;
    if (openBraces !== closeBraces) {
      issues.push(`Unbalanced braces: ${openBraces} open, ${closeBraces} close`);
    }

    // Check parenthesis balance
    const openParens = (code.match(/\(/g) || []).length;
    const closeParens = (code.match(/\)/g) || []).length;
    if (openParens !== closeParens) {
      issues.push(`Unbalanced parentheses: ${openParens} open, ${closeParens} close`);
    }

    // Check for hardcoded credentials
    const credentialPatterns = [
      /password\s*=\s*["'][^"']+["']/gi,
      /secret\s*=\s*["'][^"']+["']/gi,
      /api[_-]?key\s*=\s*["'][^"']+["']/gi,
      /token\s*=\s*["'][A-Za-z0-9_-]{20,}["']/gi,
    ];

    for (const pattern of credentialPatterns) {
      if (pattern.test(code)) {
        issues.push(`Potential hardcoded credential detected: ${pattern.source}`);
      }
    }

    // Check for empty catch blocks
    if (/catch\s*\([^)]+\)\s*{\s*}/g.test(code)) {
      issues.push('Empty catch block detected');
    }

    return {
      isValid: issues.length === 0,
      issues,
    };
  }

  /**
   * Generate markdown code block with syntax highlighting
   */
  wrapInMarkdown(code: string, title?: string): string {
    const header = title ? `### ${title}\n\n` : '';
    return `${header}\`\`\`java\n${code}\n\`\`\``;
  }

  /**
   * Generate all code artifacts for TDD document
   */
  async generateAllArtifacts(
    extractedData: Record<string, unknown>
  ): Promise<Record<string, string>> {
    const params = this.extractParams(extractedData);
    const artifacts: Record<string, string> = {};

    // Generate each template
    const templateNames: TemplateName[] = [
      'base-client',
      'oauth-client',
      'paginator',
      'error-handler',
      'rate-limiter',
      'batch-processor',
      'token-manager',
    ];

    for (const name of templateNames) {
      try {
        artifacts[name] = await this.generateFromTemplate(name, params);
      } catch (error) {
        console.error(`Failed to generate ${name}:`, error);
        artifacts[name] = `// Failed to generate ${name}`;
      }
    }

    // Generate model classes for API objects
    const apiObjects = params.API_OBJECTS.slice(0, 5); // Limit to top 5
    for (const obj of apiObjects) {
      try {
        artifacts[`model-${obj.toLowerCase()}`] = await this.generateModelClass(obj, params);
      } catch (error) {
        console.error(`Failed to generate model for ${obj}:`, error);
      }
    }

    return artifacts;
  }
}
