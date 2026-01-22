import { NextRequest, NextResponse } from 'next/server';

export interface TestAPIRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: string;
  timeout?: number; // ms, default 30000
}

export interface TestAPIResponse {
  success: boolean;
  statusCode?: number;
  statusText?: string;
  headers?: Record<string, string>;
  body?: string;
  responseTime?: number;
  error?: string;
}

// Blocked hosts for security
const BLOCKED_HOSTS = [
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '169.254.',  // Link-local
  '10.',       // Private
  '172.16.',   // Private
  '172.17.',
  '172.18.',
  '172.19.',
  '172.20.',
  '172.21.',
  '172.22.',
  '172.23.',
  '172.24.',
  '172.25.',
  '172.26.',
  '172.27.',
  '172.28.',
  '172.29.',
  '172.30.',
  '172.31.',
  '192.168.', // Private
];

function isBlockedHost(url: string): boolean {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.toLowerCase();

    for (const blocked of BLOCKED_HOSTS) {
      if (hostname === blocked || hostname.startsWith(blocked)) {
        return true;
      }
    }

    return false;
  } catch {
    return true; // Block invalid URLs
  }
}

export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    const body: TestAPIRequest = await request.json();
    const { method, url, headers, body: requestBody, timeout = 30000 } = body;

    // Validate required fields
    if (!url) {
      return NextResponse.json<TestAPIResponse>(
        { success: false, error: 'URL is required' },
        { status: 400 }
      );
    }

    if (!method) {
      return NextResponse.json<TestAPIResponse>(
        { success: false, error: 'HTTP method is required' },
        { status: 400 }
      );
    }

    // Validate URL format
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      return NextResponse.json<TestAPIResponse>(
        { success: false, error: 'Invalid URL format' },
        { status: 400 }
      );
    }

    // Only allow HTTP/HTTPS
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      return NextResponse.json<TestAPIResponse>(
        { success: false, error: 'Only HTTP and HTTPS protocols are allowed' },
        { status: 400 }
      );
    }

    // Block private/local addresses
    if (isBlockedHost(url)) {
      return NextResponse.json<TestAPIResponse>(
        { success: false, error: 'Cannot make requests to private/local addresses' },
        { status: 400 }
      );
    }

    // Validate method
    const allowedMethods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];
    if (!allowedMethods.includes(method.toUpperCase())) {
      return NextResponse.json<TestAPIResponse>(
        { success: false, error: `Invalid HTTP method. Allowed: ${allowedMethods.join(', ')}` },
        { status: 400 }
      );
    }

    // Build fetch options
    const fetchOptions: RequestInit = {
      method: method.toUpperCase(),
      headers: {
        // Default headers
        'User-Agent': 'ConnectorFactory-APITester/1.0',
        ...headers,
      },
    };

    // Add body for methods that support it
    if (requestBody && ['POST', 'PUT', 'PATCH'].includes(method.toUpperCase())) {
      fetchOptions.body = requestBody;

      // Set Content-Type if not provided
      if (!headers['Content-Type'] && !headers['content-type']) {
        (fetchOptions.headers as Record<string, string>)['Content-Type'] = 'application/json';
      }
    }

    // Create AbortController for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    fetchOptions.signal = controller.signal;

    // Execute the request
    let response: Response;
    try {
      response = await fetch(url, fetchOptions);
    } catch (err) {
      clearTimeout(timeoutId);

      if (err instanceof Error && err.name === 'AbortError') {
        return NextResponse.json<TestAPIResponse>(
          {
            success: false,
            error: `Request timed out after ${timeout}ms`,
            responseTime: Date.now() - startTime,
          },
          { status: 408 }
        );
      }

      return NextResponse.json<TestAPIResponse>(
        {
          success: false,
          error: err instanceof Error ? err.message : 'Network error',
          responseTime: Date.now() - startTime,
        },
        { status: 502 }
      );
    }

    clearTimeout(timeoutId);

    // Extract response headers
    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });

    // Get response body
    let responseBody: string;
    try {
      responseBody = await response.text();
    } catch {
      responseBody = '[Unable to read response body]';
    }

    // Try to format JSON responses
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json') && responseBody) {
      try {
        responseBody = JSON.stringify(JSON.parse(responseBody), null, 2);
      } catch {
        // Keep original if not valid JSON
      }
    }

    return NextResponse.json<TestAPIResponse>({
      success: response.ok,
      statusCode: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
      body: responseBody,
      responseTime: Date.now() - startTime,
    });
  } catch (error) {
    return NextResponse.json<TestAPIResponse>(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
        responseTime: Date.now() - startTime,
      },
      { status: 500 }
    );
  }
}
