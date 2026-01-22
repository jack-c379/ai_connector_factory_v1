// Error handling utilities for Edge Functions

import { corsHeaders } from './cors.ts';

export interface ErrorResponse {
  error: string;
  message: string;
  details?: Record<string, unknown>;
}

export function createErrorResponse(
  message: string,
  status: number = 500,
  details?: Record<string, unknown>
): Response {
  const body: ErrorResponse = {
    error: getErrorType(status),
    message,
    details,
  };

  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function getErrorType(status: number): string {
  switch (status) {
    case 400:
      return 'BAD_REQUEST';
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 429:
      return 'RATE_LIMITED';
    default:
      return 'INTERNAL_ERROR';
  }
}

export function createSuccessResponse(
  data: Record<string, unknown>,
  status: number = 200
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}
