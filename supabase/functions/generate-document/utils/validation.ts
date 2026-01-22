// Validation utilities for URL and content quality checking

export enum ErrorCode {
  // URL Validation Errors
  INVALID_URL = 'INVALID_URL',
  URL_NOT_REACHABLE = 'URL_NOT_REACHABLE',
  URL_NOT_API_DOCS = 'URL_NOT_API_DOCS',

  // Content Quality Errors
  INSUFFICIENT_API_DATA = 'INSUFFICIENT_API_DATA',
  NO_ENDPOINTS_FOUND = 'NO_ENDPOINTS_FOUND',
  NO_AUTH_INFO_FOUND = 'NO_AUTH_INFO_FOUND',
  MARKETING_PAGE_DETECTED = 'MARKETING_PAGE_DETECTED',

  // API Key Errors
  INVALID_ANTHROPIC_KEY = 'INVALID_ANTHROPIC_KEY',
  INVALID_GROQ_KEY = 'INVALID_GROQ_KEY',
  API_KEY_EXPIRED = 'API_KEY_EXPIRED',

  // Processing Errors
  SCRAPING_FAILED = 'SCRAPING_FAILED',
  EXTRACTION_FAILED = 'EXTRACTION_FAILED',
  GENERATION_TIMEOUT = 'GENERATION_TIMEOUT',
  LLM_API_ERROR = 'LLM_API_ERROR',

  // General Errors
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

export interface ValidationResult {
  isValid: boolean;
  errorCode?: ErrorCode;
  errorMessage?: string;
  userMessage?: string;
  warnings?: string[];
  qualityScore?: number;
  suggestions?: string[];
}

export interface ContentQualityReport {
  overallScore: number; // 0-100
  isApiDocumentation: boolean;
  hasEndpoints: boolean;
  hasAuthInfo: boolean;
  hasDataModels: boolean;
  hasRateLimits: boolean;
  hasErrorCodes: boolean;
  contentType: 'api_docs' | 'marketing' | 'product_page' | 'unknown';
  warnings: string[];
  suggestions: string[];
}

/**
 * Validate URL format and check if it looks like API documentation
 */
export function validateUrl(url: string): ValidationResult {
  // Check URL format
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return {
        isValid: false,
        errorCode: ErrorCode.INVALID_URL,
        errorMessage: 'URL must use HTTP or HTTPS protocol',
        userMessage: 'Please enter a valid URL starting with http:// or https://',
      };
    }
  } catch {
    return {
      isValid: false,
      errorCode: ErrorCode.INVALID_URL,
      errorMessage: 'Invalid URL format',
      userMessage: 'The URL you entered is not valid. Please check and try again.',
    };
  }

  // Check for common API documentation URL patterns
  const apiDocPatterns = [
    /\/api\//i,
    /\/docs\//i,
    /\/documentation\//i,
    /\/reference\//i,
    /\/developer/i,
    /\/swagger/i,
    /\/openapi/i,
    /api\./i,
    /developers?\./i,
  ];

  const looksLikeApiDocs = apiDocPatterns.some(pattern => pattern.test(url));

  // Check for marketing page patterns
  const marketingPatterns = [
    /\/pricing\/?$/i,
    /\/features\/?$/i,
    /\/about\/?$/i,
    /\/contact\/?$/i,
    /\/blog\/?$/i,
    /^https?:\/\/[^\/]+\/?$/i, // Root domain only
  ];

  const looksLikeMarketing = marketingPatterns.some(pattern => pattern.test(url));

  const warnings: string[] = [];
  const suggestions: string[] = [];

  if (!looksLikeApiDocs) {
    warnings.push('URL does not appear to be API documentation');
    suggestions.push('Consider using a URL that points directly to API documentation (e.g., /api/docs, /developer/reference)');
  }

  if (looksLikeMarketing) {
    warnings.push('URL appears to be a marketing or product page');
    suggestions.push('Marketing pages typically lack technical API details. Try finding the developer documentation section.');
  }

  return {
    isValid: true,
    warnings,
    suggestions,
  };
}

/**
 * Analyze extracted content quality and determine if it's suitable for documentation generation
 */
export function analyzeContentQuality(extractedData: Record<string, unknown>): ContentQualityReport {
  const warnings: string[] = [];
  const suggestions: string[] = [];
  let score = 0;

  // Check for endpoints/API information
  const hasEndpoints = !!(
    extractedData.endpoints ||
    extractedData.apiObjects ||
    (extractedData.technicalDetails as Record<string, unknown>)?.apis
  );
  if (hasEndpoints) {
    score += 25;
  } else {
    warnings.push('No API endpoints detected in the content');
    suggestions.push('Make sure the URL points to actual API reference documentation');
  }

  // Check for authentication information
  const techDetails = extractedData.technicalDetails as Record<string, unknown> | undefined;
  const authInfo = techDetails?.authentication as Record<string, unknown> | undefined;
  const hasAuthInfo = !!(
    authInfo?.methods ||
    authInfo?.oauthFlows ||
    extractedData.securityFeatures
  );
  if (hasAuthInfo) {
    score += 20;
  } else {
    warnings.push('No authentication methods detected');
    suggestions.push('Look for API documentation that includes authentication guides');
  }

  // Check for data models/objects
  const hasDataModels = !!(
    extractedData.apiObjects ||
    (techDetails?.dataFormats)
  );
  if (hasDataModels) {
    score += 20;
  }

  // Check for rate limits
  const rateLimits = techDetails?.rateLimits as Record<string, unknown> | undefined;
  const hasRateLimits = !!(
    rateLimits?.requestsPerSecond ||
    rateLimits?.requestsPerDay
  );
  if (hasRateLimits) {
    score += 15;
  }

  // Check for error codes/handling info
  const hasErrorCodes = !!(
    extractedData.errorCodes ||
    (extractedData.rawContent as Record<string, unknown>)?.rawText?.toString().toLowerCase().includes('error code')
  );
  if (hasErrorCodes) {
    score += 10;
  }

  // Check raw content quality
  const rawContent = extractedData.rawContent as Record<string, unknown> | undefined;
  const rawText = (rawContent?.rawText as string) || '';

  // Check for code examples
  const codeBlocks = rawContent?.codeBlocks as unknown[] | undefined;
  if (codeBlocks && codeBlocks.length > 0) {
    score += 10;
  }

  // Determine content type
  let contentType: ContentQualityReport['contentType'] = 'unknown';

  // Marketing page indicators
  const marketingKeywords = [
    'get started free',
    'sign up today',
    'contact sales',
    'pricing plans',
    'customer success',
    'trusted by',
    'why choose',
    'benefits',
  ];

  const apiDocKeywords = [
    'api reference',
    'endpoint',
    'request',
    'response',
    'authentication',
    'authorization',
    'http method',
    'get /api',
    'post /api',
    'curl',
    'sdk',
  ];

  const textLower = rawText.toLowerCase();
  const marketingScore = marketingKeywords.filter(kw => textLower.includes(kw)).length;
  const apiDocScore = apiDocKeywords.filter(kw => textLower.includes(kw)).length;

  if (apiDocScore > marketingScore && apiDocScore >= 3) {
    contentType = 'api_docs';
  } else if (marketingScore > apiDocScore && marketingScore >= 3) {
    contentType = 'marketing';
    warnings.push('Content appears to be marketing material rather than API documentation');
    suggestions.push('This page contains promotional content. Look for a "Developers" or "API Reference" section on the website.');
    score = Math.min(score, 30); // Cap score for marketing pages
  } else if (score < 20) {
    contentType = 'product_page';
    warnings.push('Content appears to be a product overview page');
    suggestions.push('Product pages lack technical API details. Search for developer documentation or API reference.');
  }

  // Check if it's a valid API documentation page
  const isApiDocumentation = contentType === 'api_docs' || score >= 50;

  return {
    overallScore: Math.min(100, score),
    isApiDocumentation,
    hasEndpoints,
    hasAuthInfo,
    hasDataModels,
    hasRateLimits,
    hasErrorCodes,
    contentType,
    warnings,
    suggestions,
  };
}

/**
 * Build a user-friendly error response
 */
export function buildErrorResponse(
  errorCode: ErrorCode,
  details?: string
): {
  error: true;
  code: ErrorCode;
  message: string;
  userMessage: string;
  suggestions: string[];
} {
  const errorMessages: Record<ErrorCode, { message: string; userMessage: string; suggestions: string[] }> = {
    [ErrorCode.INVALID_URL]: {
      message: 'Invalid URL format',
      userMessage: 'The URL you entered is not valid.',
      suggestions: ['Check for typos in the URL', 'Make sure the URL starts with http:// or https://'],
    },
    [ErrorCode.URL_NOT_REACHABLE]: {
      message: 'URL is not reachable',
      userMessage: 'We could not access the URL you provided.',
      suggestions: ['Check if the website is online', 'Verify you have the correct URL', 'Try again in a few minutes'],
    },
    [ErrorCode.URL_NOT_API_DOCS]: {
      message: 'URL does not appear to be API documentation',
      userMessage: 'This URL does not seem to contain API documentation.',
      suggestions: [
        'Look for URLs containing /api/, /docs/, or /developer/',
        'Find the API Reference or Developer Documentation section',
        'Check if the platform has a separate developer portal',
      ],
    },
    [ErrorCode.INSUFFICIENT_API_DATA]: {
      message: 'Insufficient API data extracted',
      userMessage: 'We could not find enough API information on this page.',
      suggestions: [
        'Try a more specific API documentation page',
        'Look for pages with endpoint references, authentication guides, or API objects',
        'Some platforms split documentation across multiple pages - try the main API reference page',
      ],
    },
    [ErrorCode.NO_ENDPOINTS_FOUND]: {
      message: 'No API endpoints found',
      userMessage: 'No API endpoints were detected in this documentation.',
      suggestions: [
        'Make sure the page contains actual API endpoint definitions',
        'Look for REST API reference or GraphQL schema documentation',
      ],
    },
    [ErrorCode.NO_AUTH_INFO_FOUND]: {
      message: 'No authentication information found',
      userMessage: 'Authentication details were not found.',
      suggestions: [
        'Check if there is a separate authentication guide',
        'Some APIs use standard OAuth - we will infer from common patterns',
      ],
    },
    [ErrorCode.MARKETING_PAGE_DETECTED]: {
      message: 'Marketing page detected instead of API documentation',
      userMessage: 'This appears to be a marketing or product page, not API documentation.',
      suggestions: [
        'Look for a "Developers", "API", or "Documentation" link on the page',
        'Many platforms have separate developer portals (e.g., developer.example.com)',
        'Search for "[platform name] API documentation" to find the right URL',
      ],
    },
    [ErrorCode.INVALID_ANTHROPIC_KEY]: {
      message: 'Invalid Anthropic API key',
      userMessage: 'The Anthropic API key you provided is invalid.',
      suggestions: [
        'Check that you copied the full API key',
        'Verify your API key at console.anthropic.com',
        'Make sure the key has not been revoked',
      ],
    },
    [ErrorCode.INVALID_GROQ_KEY]: {
      message: 'Invalid Groq API key',
      userMessage: 'The Groq API key you provided is invalid.',
      suggestions: [
        'Check that you copied the full API key',
        'Verify your API key at console.groq.com',
      ],
    },
    [ErrorCode.API_KEY_EXPIRED]: {
      message: 'API key has expired',
      userMessage: 'One of your API keys has expired.',
      suggestions: [
        'Generate a new API key from the provider console',
        'Check your billing status with the API provider',
      ],
    },
    [ErrorCode.SCRAPING_FAILED]: {
      message: 'Failed to fetch URL content',
      userMessage: 'We could not retrieve content from this URL.',
      suggestions: [
        'The website may be blocking automated access',
        'Try a different documentation URL from the same platform',
        'Check if the page requires authentication to view',
      ],
    },
    [ErrorCode.EXTRACTION_FAILED]: {
      message: 'Content extraction failed',
      userMessage: 'We could not extract structured data from the page.',
      suggestions: [
        'The page format may not be supported',
        'Try a different page with clearer API documentation structure',
      ],
    },
    [ErrorCode.GENERATION_TIMEOUT]: {
      message: 'Document generation timed out',
      userMessage: 'The document generation took too long and timed out.',
      suggestions: [
        'Try again - this may be a temporary issue',
        'The documentation may be very large - try a more specific page',
        'Check your internet connection',
      ],
    },
    [ErrorCode.LLM_API_ERROR]: {
      message: 'AI service error',
      userMessage: 'There was an error with the AI service.',
      suggestions: [
        'This is usually temporary - try again in a few moments',
        'Check if your API key has sufficient credits',
      ],
    },
    [ErrorCode.UNKNOWN_ERROR]: {
      message: details || 'An unknown error occurred',
      userMessage: 'Something went wrong. Please try again.',
      suggestions: [
        'Try refreshing the page and submitting again',
        'If the problem persists, try a different URL',
      ],
    },
  };

  const errorInfo = errorMessages[errorCode] || errorMessages[ErrorCode.UNKNOWN_ERROR];

  return {
    error: true,
    code: errorCode,
    message: details || errorInfo.message,
    userMessage: errorInfo.userMessage,
    suggestions: errorInfo.suggestions,
  };
}

/**
 * Validate API keys format (basic check)
 */
export function validateApiKeys(apiKeys: { anthropic?: string; groq?: string }): ValidationResult {
  const warnings: string[] = [];

  // Check Anthropic key format (sk-ant-...)
  if (!apiKeys.anthropic) {
    return {
      isValid: false,
      errorCode: ErrorCode.INVALID_ANTHROPIC_KEY,
      errorMessage: 'Anthropic API key is required',
      userMessage: 'Please provide your Anthropic API key.',
    };
  }

  if (!apiKeys.anthropic.startsWith('sk-ant-')) {
    warnings.push('Anthropic API key does not match expected format (should start with sk-ant-)');
  }

  // Check Groq key format (gsk_...)
  if (!apiKeys.groq) {
    return {
      isValid: false,
      errorCode: ErrorCode.INVALID_GROQ_KEY,
      errorMessage: 'Groq API key is required',
      userMessage: 'Please provide your Groq API key.',
    };
  }

  if (!apiKeys.groq.startsWith('gsk_')) {
    warnings.push('Groq API key does not match expected format (should start with gsk_)');
  }

  return {
    isValid: true,
    warnings,
  };
}
