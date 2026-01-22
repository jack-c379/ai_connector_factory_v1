'use client';

import { useState, useCallback } from 'react';
import { APIRequest, parseCodeSnippet, detectTokens, replaceTokens } from '@/lib/utils/parseApiCode';
import { TestAPIResponse } from '@/app/api/test-api/route';

export interface APITesterState {
  isOpen: boolean;
  isLoading: boolean;
  request: APIRequest | null;
  response: TestAPIResponse | null;
  error: string | null;
  tokens: string[];
  tokenValues: Record<string, string>;
}

export interface UseAPITesterReturn {
  state: APITesterState;
  openTester: (code: string, language: string) => void;
  closeTester: () => void;
  updateRequest: (updates: Partial<APIRequest>) => void;
  updateTokenValue: (token: string, value: string) => void;
  executeRequest: () => Promise<void>;
  reset: () => void;
}

const initialState: APITesterState = {
  isOpen: false,
  isLoading: false,
  request: null,
  response: null,
  error: null,
  tokens: [],
  tokenValues: {},
};

export function useAPITester(): UseAPITesterReturn {
  const [state, setState] = useState<APITesterState>(initialState);

  const openTester = useCallback((code: string, language: string) => {
    const result = parseCodeSnippet(code, language);

    if (!result.success || !result.request) {
      setState({
        ...initialState,
        isOpen: true,
        error: result.error || 'Failed to parse code snippet',
      });
      return;
    }

    const tokens = detectTokens(result.request);
    const tokenValues: Record<string, string> = {};
    tokens.forEach(token => {
      tokenValues[token] = '';
    });

    setState({
      isOpen: true,
      isLoading: false,
      request: result.request,
      response: null,
      error: null,
      tokens,
      tokenValues,
    });
  }, []);

  const closeTester = useCallback(() => {
    setState(initialState);
  }, []);

  const updateRequest = useCallback((updates: Partial<APIRequest>) => {
    setState(prev => {
      if (!prev.request) return prev;
      return {
        ...prev,
        request: {
          ...prev.request,
          ...updates,
        },
      };
    });
  }, []);

  const updateTokenValue = useCallback((token: string, value: string) => {
    setState(prev => ({
      ...prev,
      tokenValues: {
        ...prev.tokenValues,
        [token]: value,
      },
    }));
  }, []);

  const executeRequest = useCallback(async () => {
    if (!state.request) return;

    setState(prev => ({
      ...prev,
      isLoading: true,
      error: null,
      response: null,
    }));

    try {
      // Replace tokens with values
      const finalRequest = replaceTokens(state.request, state.tokenValues);

      const response = await fetch('/api/test-api', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          method: finalRequest.method,
          url: finalRequest.url,
          headers: finalRequest.headers,
          body: finalRequest.body,
          timeout: 30000,
        }),
      });

      const data: TestAPIResponse = await response.json();

      setState(prev => ({
        ...prev,
        isLoading: false,
        response: data,
        error: data.success ? null : data.error || null,
      }));
    } catch (err) {
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to execute request',
      }));
    }
  }, [state.request, state.tokenValues]);

  const reset = useCallback(() => {
    setState(prev => ({
      ...prev,
      response: null,
      error: null,
    }));
  }, []);

  return {
    state,
    openTester,
    closeTester,
    updateRequest,
    updateTokenValue,
    executeRequest,
    reset,
  };
}
