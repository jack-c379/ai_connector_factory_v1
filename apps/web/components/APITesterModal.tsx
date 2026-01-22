'use client';

import { useEffect, useRef, useState } from 'react';
import {
  X,
  Play,
  Loader2,
  Copy,
  Check,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { UseAPITesterReturn } from '@/lib/hooks/useAPITester';

interface APITesterModalProps {
  tester: UseAPITesterReturn;
}

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];

export function APITesterModal({ tester }: APITesterModalProps) {
  const { state, closeTester, updateRequest, updateTokenValue, executeRequest, reset } = tester;
  const modalRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [showHeaders, setShowHeaders] = useState(true);
  const [showResponseHeaders, setShowResponseHeaders] = useState(false);
  const [newHeaderKey, setNewHeaderKey] = useState('');
  const [newHeaderValue, setNewHeaderValue] = useState('');

  // Close on escape
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeTester();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [closeTester]);

  // Close on backdrop click
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) closeTester();
  };

  if (!state.isOpen) return null;

  const { request, response, isLoading, error, tokens, tokenValues } = state;

  const copyResponse = () => {
    if (response?.body) {
      navigator.clipboard.writeText(response.body);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const addHeader = () => {
    if (newHeaderKey && newHeaderValue && request) {
      updateRequest({
        headers: {
          ...request.headers,
          [newHeaderKey]: newHeaderValue,
        },
      });
      setNewHeaderKey('');
      setNewHeaderValue('');
    }
  };

  const removeHeader = (key: string) => {
    if (request) {
      const newHeaders = { ...request.headers };
      delete newHeaders[key];
      updateRequest({ headers: newHeaders });
    }
  };

  const updateHeader = (oldKey: string, newKey: string, value: string) => {
    if (request) {
      const newHeaders = { ...request.headers };
      if (oldKey !== newKey) {
        delete newHeaders[oldKey];
      }
      newHeaders[newKey] = value;
      updateRequest({ headers: newHeaders });
    }
  };

  const getStatusColor = (code?: number) => {
    if (!code) return 'text-slate-500';
    if (code >= 200 && code < 300) return 'text-green-600';
    if (code >= 300 && code < 400) return 'text-blue-600';
    if (code >= 400 && code < 500) return 'text-amber-600';
    return 'text-red-600';
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={handleBackdropClick}
    >
      <div
        ref={modalRef}
        className="bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <h2 className="text-lg font-semibold text-slate-900">API Test Runner</h2>
          <button
            onClick={closeTester}
            className="p-1 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
          {/* Request Panel */}
          <div className="flex-1 overflow-y-auto border-b lg:border-b-0 lg:border-r border-slate-200 p-4">
            <h3 className="text-sm font-medium text-slate-700 mb-3">Request</h3>

            {/* Token Placeholders */}
            {tokens.length > 0 && (
              <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <h4 className="text-xs font-medium text-amber-700 mb-2">
                  Fill in placeholder values:
                </h4>
                <div className="space-y-2">
                  {tokens.map(token => (
                    <div key={token} className="flex items-center gap-2">
                      <label className="text-xs text-amber-600 font-mono w-24 truncate">
                        {`{${token}}`}
                      </label>
                      <input
                        type={token.toLowerCase().includes('key') || token.toLowerCase().includes('token') ? 'password' : 'text'}
                        value={tokenValues[token] || ''}
                        onChange={e => updateTokenValue(token, e.target.value)}
                        placeholder={`Enter ${token}`}
                        className="flex-1 px-2 py-1 text-sm border border-amber-300 rounded focus:ring-1 focus:ring-amber-400 focus:border-amber-400"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Method & URL */}
            <div className="flex gap-2 mb-4">
              <select
                value={request?.method || 'GET'}
                onChange={e => updateRequest({ method: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                {HTTP_METHODS.map(method => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={request?.url || ''}
                onChange={e => updateRequest({ url: e.target.value })}
                placeholder="https://api.example.com/endpoint"
                className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            {/* Headers */}
            <div className="mb-4">
              <button
                onClick={() => setShowHeaders(!showHeaders)}
                className="flex items-center gap-1 text-sm font-medium text-slate-700 mb-2"
              >
                {showHeaders ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
                Headers ({Object.keys(request?.headers || {}).length})
              </button>

              {showHeaders && (
                <div className="space-y-2">
                  {Object.entries(request?.headers || {}).map(([key, value]) => (
                    <div key={key} className="flex gap-2">
                      <input
                        type="text"
                        value={key}
                        onChange={e => updateHeader(key, e.target.value, value)}
                        className="w-1/3 px-2 py-1 text-sm border border-slate-300 rounded focus:ring-1 focus:ring-blue-500"
                        placeholder="Header name"
                      />
                      <input
                        type={key.toLowerCase().includes('auth') || key.toLowerCase().includes('key') ? 'password' : 'text'}
                        value={value}
                        onChange={e => updateHeader(key, key, e.target.value)}
                        className="flex-1 px-2 py-1 text-sm border border-slate-300 rounded focus:ring-1 focus:ring-blue-500 font-mono"
                        placeholder="Header value"
                      />
                      <button
                        onClick={() => removeHeader(key)}
                        className="px-2 text-slate-400 hover:text-red-500"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}

                  {/* Add new header */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newHeaderKey}
                      onChange={e => setNewHeaderKey(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && addHeader()}
                      className="w-1/3 px-2 py-1 text-sm border border-dashed border-slate-300 rounded focus:ring-1 focus:ring-blue-500"
                      placeholder="New header"
                    />
                    <input
                      type="text"
                      value={newHeaderValue}
                      onChange={e => setNewHeaderValue(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && addHeader()}
                      className="flex-1 px-2 py-1 text-sm border border-dashed border-slate-300 rounded focus:ring-1 focus:ring-blue-500"
                      placeholder="Value"
                    />
                    <button
                      onClick={addHeader}
                      disabled={!newHeaderKey || !newHeaderValue}
                      className="px-3 py-1 text-sm bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded"
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Body */}
            {['POST', 'PUT', 'PATCH'].includes(request?.method || '') && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Request Body
                </label>
                <textarea
                  value={request?.body || ''}
                  onChange={e => updateRequest({ body: e.target.value })}
                  placeholder="{ }"
                  rows={6}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-y"
                />
              </div>
            )}

            {/* Original Code Reference */}
            {request?.rawCode && (
              <div className="mt-4 p-3 bg-slate-50 rounded-lg">
                <h4 className="text-xs font-medium text-slate-500 mb-2">Original Code:</h4>
                <pre className="text-xs text-slate-600 font-mono overflow-x-auto max-h-24">
                  {request.rawCode}
                </pre>
              </div>
            )}
          </div>

          {/* Response Panel */}
          <div className="flex-1 overflow-y-auto p-4 bg-slate-50">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-slate-700">Response</h3>
              {response && (
                <button
                  onClick={copyResponse}
                  className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      Copy
                    </>
                  )}
                </button>
              )}
            </div>

            {!response && !error && !isLoading && (
              <div className="h-48 flex items-center justify-center text-slate-400 text-sm">
                Click &quot;Send&quot; to execute the request
              </div>
            )}

            {isLoading && (
              <div className="h-48 flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
              </div>
            )}

            {error && !isLoading && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-medium text-red-700">Error</h4>
                    <p className="text-sm text-red-600 mt-1">{error}</p>
                  </div>
                </div>
              </div>
            )}

            {response && !isLoading && (
              <div className="space-y-4">
                {/* Status */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    {response.success ? (
                      <CheckCircle className="w-4 h-4 text-green-500" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-amber-500" />
                    )}
                    <span className={cn('font-mono font-semibold', getStatusColor(response.statusCode))}>
                      {response.statusCode} {response.statusText}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500">
                    {response.responseTime}ms
                  </span>
                </div>

                {/* Response Headers */}
                {response.headers && Object.keys(response.headers).length > 0 && (
                  <div>
                    <button
                      onClick={() => setShowResponseHeaders(!showResponseHeaders)}
                      className="flex items-center gap-1 text-xs font-medium text-slate-500 mb-2"
                    >
                      {showResponseHeaders ? (
                        <ChevronDown className="w-3 h-3" />
                      ) : (
                        <ChevronRight className="w-3 h-3" />
                      )}
                      Response Headers ({Object.keys(response.headers).length})
                    </button>

                    {showResponseHeaders && (
                      <div className="p-2 bg-white rounded border border-slate-200 text-xs font-mono max-h-32 overflow-y-auto">
                        {Object.entries(response.headers).map(([key, value]) => (
                          <div key={key} className="flex gap-2 py-0.5">
                            <span className="text-slate-500">{key}:</span>
                            <span className="text-slate-700 break-all">{value}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Response Body */}
                <div>
                  <h4 className="text-xs font-medium text-slate-500 mb-2">Body</h4>
                  <pre className="p-3 bg-slate-800 text-slate-100 rounded-lg text-xs font-mono overflow-auto max-h-80">
                    {response.body || '(empty)'}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-slate-50">
          <button
            onClick={reset}
            disabled={isLoading || !response}
            className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-200 rounded-lg disabled:opacity-50 transition-colors"
          >
            Clear Response
          </button>
          <div className="flex gap-3">
            <button
              onClick={closeTester}
              className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Close
            </button>
            <button
              onClick={executeRequest}
              disabled={isLoading || !request?.url}
              className={cn(
                'flex items-center gap-2 px-5 py-2 rounded-lg font-medium text-white transition-colors',
                isLoading ? 'bg-blue-400' : 'bg-blue-600 hover:bg-blue-700',
                (!request?.url) && 'opacity-50 cursor-not-allowed'
              )}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  Send
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
