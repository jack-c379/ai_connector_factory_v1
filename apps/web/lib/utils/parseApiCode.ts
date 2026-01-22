// API Code Parsing Utilities
// Parses curl commands, HTTP snippets, and JavaScript fetch code

export interface APIRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: string;
  rawCode: string;
}

export interface ParseResult {
  success: boolean;
  request?: APIRequest;
  error?: string;
}

/**
 * Determine if a code snippet is testable (contains API call syntax)
 */
export function isTestableCode(code: string, language: string): boolean {
  const testableLanguages = ['bash', 'shell', 'curl', 'http', 'javascript', 'typescript', 'js', 'ts'];

  // Check language
  if (!testableLanguages.includes(language.toLowerCase())) {
    return false;
  }

  // Check for API patterns
  const apiPatterns = [
    /curl\s+(-[a-zA-Z]\s+)*["']?https?:\/\//i,  // curl commands
    /curl\s+/i,                                  // simple curl
    /^(GET|POST|PUT|DELETE|PATCH)\s+/m,         // HTTP method
    /fetch\s*\(\s*["'`]https?:\/\//i,           // fetch calls
    /axios\.(get|post|put|delete|patch)\s*\(/i, // axios calls
    /https?:\/\/[^\s"']+/i,                     // Contains URL
  ];

  return apiPatterns.some(pattern => pattern.test(code));
}

/**
 * Parse a code snippet and extract API request details
 */
export function parseCodeSnippet(code: string, language: string): ParseResult {
  const lang = language.toLowerCase();

  try {
    // Try curl parser first (most common)
    if (lang === 'bash' || lang === 'shell' || lang === 'curl' || code.includes('curl ')) {
      const result = parseCurlCommand(code);
      if (result.success) return result;
    }

    // Try HTTP snippet parser
    if (lang === 'http' || /^(GET|POST|PUT|DELETE|PATCH)\s+/m.test(code)) {
      const result = parseHttpSnippet(code);
      if (result.success) return result;
    }

    // Try JavaScript/TypeScript fetch parser
    if (lang === 'javascript' || lang === 'typescript' || lang === 'js' || lang === 'ts') {
      const result = parseFetchCode(code);
      if (result.success) return result;
    }

    // Last resort: try to extract URL
    const urlMatch = code.match(/https?:\/\/[^\s"'`]+/);
    if (urlMatch) {
      return {
        success: true,
        request: {
          method: 'GET',
          url: urlMatch[0],
          headers: {},
          rawCode: code,
        },
      };
    }

    return { success: false, error: 'Could not parse API request from code' };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Parse error' };
  }
}

/**
 * Parse curl command into API request
 */
function parseCurlCommand(code: string): ParseResult {
  const headers: Record<string, string> = {};
  let method = 'GET';
  let url = '';
  let body: string | undefined;

  // Normalize the code: handle line continuations and multiple lines
  const normalizedCode = code
    .replace(/\\\n/g, ' ')  // Handle backslash line continuations
    .replace(/\n/g, ' ')    // Join lines
    .trim();

  // Extract URL (can be quoted or unquoted)
  const urlPatterns = [
    /curl\s+(?:[^"']*\s+)?["']?(https?:\/\/[^\s"']+)["']?/i,
    /["'](https?:\/\/[^"']+)["']/,
    /(https?:\/\/[^\s"']+)/,
  ];

  for (const pattern of urlPatterns) {
    const match = normalizedCode.match(pattern);
    if (match) {
      url = match[1];
      break;
    }
  }

  if (!url) {
    return { success: false, error: 'No URL found in curl command' };
  }

  // Extract method (-X or --request)
  const methodMatch = normalizedCode.match(/-X\s+(\w+)|--request\s+(\w+)/i);
  if (methodMatch) {
    method = (methodMatch[1] || methodMatch[2]).toUpperCase();
  }

  // Extract headers (-H or --header)
  const headerRegex = /-H\s+["']([^"']+)["']|--header\s+["']([^"']+)["']/gi;
  let headerMatch;
  while ((headerMatch = headerRegex.exec(normalizedCode)) !== null) {
    const headerValue = headerMatch[1] || headerMatch[2];
    const colonIndex = headerValue.indexOf(':');
    if (colonIndex > 0) {
      const key = headerValue.substring(0, colonIndex).trim();
      const value = headerValue.substring(colonIndex + 1).trim();
      headers[key] = value;
    }
  }

  // Extract body (-d or --data or --data-raw)
  const bodyPatterns = [
    /-d\s+["']([^"']+)["'](?=\s+-|$)/,
    /--data\s+["']([^"']+)["'](?=\s+-|$)/,
    /--data-raw\s+["']([^"']+)["'](?=\s+-|$)/,
  ];

  for (const pattern of bodyPatterns) {
    const match = normalizedCode.match(pattern);
    if (match) {
      body = match[1];
      // If body looks like JSON, try to parse and format it
      try {
        body = JSON.stringify(JSON.parse(body), null, 2);
      } catch {
        // Keep original if not valid JSON
      }
      // If we have a body but no method specified, assume POST
      if (!methodMatch) {
        method = 'POST';
      }
      break;
    }
  }

  return {
    success: true,
    request: {
      method,
      url,
      headers,
      body,
      rawCode: code,
    },
  };
}

/**
 * Parse HTTP snippet (RFC 7230 style)
 */
function parseHttpSnippet(code: string): ParseResult {
  const lines = code.trim().split('\n');
  const headers: Record<string, string> = {};
  let method = 'GET';
  let url = '';
  let body: string | undefined;
  let inBody = false;
  const bodyLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (i === 0) {
      // First line: METHOD /path HTTP/1.1 or METHOD https://...
      const requestLineMatch = line.match(/^(GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)\s+(\S+)/i);
      if (requestLineMatch) {
        method = requestLineMatch[1].toUpperCase();
        url = requestLineMatch[2];
      }
      continue;
    }

    if (line === '' && !inBody) {
      // Empty line marks start of body
      inBody = true;
      continue;
    }

    if (inBody) {
      bodyLines.push(line);
    } else {
      // Header line
      const colonIndex = line.indexOf(':');
      if (colonIndex > 0) {
        const key = line.substring(0, colonIndex).trim();
        const value = line.substring(colonIndex + 1).trim();

        // Handle Host header to construct full URL
        if (key.toLowerCase() === 'host' && !url.startsWith('http')) {
          url = `https://${value}${url}`;
        } else {
          headers[key] = value;
        }
      }
    }
  }

  if (!url) {
    return { success: false, error: 'No URL found in HTTP snippet' };
  }

  if (bodyLines.length > 0) {
    body = bodyLines.join('\n');
  }

  return {
    success: true,
    request: {
      method,
      url,
      headers,
      body,
      rawCode: code,
    },
  };
}

/**
 * Parse JavaScript fetch or axios code
 */
function parseFetchCode(code: string): ParseResult {
  const headers: Record<string, string> = {};
  let method = 'GET';
  let url = '';
  let body: string | undefined;

  // Extract fetch URL
  const fetchUrlMatch = code.match(/fetch\s*\(\s*["'`](https?:\/\/[^"'`]+)["'`]/i);
  if (fetchUrlMatch) {
    url = fetchUrlMatch[1];
  }

  // Extract axios URL
  if (!url) {
    const axiosMatch = code.match(/axios\.(get|post|put|delete|patch)\s*\(\s*["'`](https?:\/\/[^"'`]+)["'`]/i);
    if (axiosMatch) {
      method = axiosMatch[1].toUpperCase();
      url = axiosMatch[2];
    }
  }

  // Try to extract method from fetch options
  const methodMatch = code.match(/method\s*:\s*["'`](GET|POST|PUT|DELETE|PATCH)["'`]/i);
  if (methodMatch) {
    method = methodMatch[1].toUpperCase();
  }

  // Try to extract headers
  const headersMatch = code.match(/headers\s*:\s*\{([^}]+)\}/);
  if (headersMatch) {
    const headerContent = headersMatch[1];
    const headerRegex = /["'`]?([^"'`:,\s]+)["'`]?\s*:\s*["'`]([^"'`]+)["'`]/g;
    let match;
    while ((match = headerRegex.exec(headerContent)) !== null) {
      headers[match[1]] = match[2];
    }
  }

  // Try to extract body
  const bodyMatch = code.match(/body\s*:\s*(JSON\.stringify\s*\()?(\{[\s\S]*?\})\)?/);
  if (bodyMatch) {
    body = bodyMatch[2];
    try {
      // Clean up the body string and format as JSON
      const parsed = JSON.parse(body.replace(/'/g, '"'));
      body = JSON.stringify(parsed, null, 2);
    } catch {
      // Keep original if not parseable
    }
  }

  if (!url) {
    return { success: false, error: 'No URL found in fetch/axios code' };
  }

  return {
    success: true,
    request: {
      method,
      url,
      headers,
      body,
      rawCode: code,
    },
  };
}

/**
 * Replace placeholder tokens in URL and headers with user values
 */
export function replaceTokens(
  request: APIRequest,
  tokenValues: Record<string, string>
): APIRequest {
  let { url, headers, body } = request;

  // Replace tokens in URL
  for (const [token, value] of Object.entries(tokenValues)) {
    const pattern = new RegExp(`\\{${token}\\}|<${token}>|\\$\\{${token}\\}`, 'gi');
    url = url.replace(pattern, value);
  }

  // Replace tokens in headers
  const newHeaders: Record<string, string> = {};
  for (const [key, headerValue] of Object.entries(headers)) {
    let newValue = headerValue;
    for (const [token, value] of Object.entries(tokenValues)) {
      const pattern = new RegExp(`\\{${token}\\}|<${token}>|\\$\\{${token}\\}`, 'gi');
      newValue = newValue.replace(pattern, value);
    }
    newHeaders[key] = newValue;
  }

  // Replace tokens in body
  if (body) {
    for (const [token, value] of Object.entries(tokenValues)) {
      const pattern = new RegExp(`\\{${token}\\}|<${token}>|\\$\\{${token}\\}`, 'gi');
      body = body.replace(pattern, value);
    }
  }

  return {
    ...request,
    url,
    headers: newHeaders,
    body,
  };
}

/**
 * Detect placeholder tokens in a request
 */
export function detectTokens(request: APIRequest): string[] {
  const tokens: Set<string> = new Set();
  const tokenPattern = /\{([^}]+)\}|<([^>]+)>|\$\{([^}]+)\}/g;

  const checkText = (text: string) => {
    let match;
    while ((match = tokenPattern.exec(text)) !== null) {
      const token = match[1] || match[2] || match[3];
      if (token && !token.match(/^\d+$/)) {  // Exclude numeric placeholders
        tokens.add(token);
      }
    }
  };

  checkText(request.url);
  Object.values(request.headers).forEach(checkText);
  if (request.body) checkText(request.body);

  return Array.from(tokens);
}
