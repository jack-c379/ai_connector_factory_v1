'use client';

import { useState } from 'react';
import { X, Copy, Check, Code, FileText, ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PromptViewerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  content: string;
  agentType: string;
  sectionId: string;
}

export function PromptViewer({
  isOpen,
  onClose,
  title,
  content,
  agentType,
  sectionId,
}: PromptViewerProps) {
  const [copied, setCopied] = useState(false);
  const [showVariables, setShowVariables] = useState(true);

  if (!isOpen) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Extract template variables from content
  const extractVariables = (text: string): string[] => {
    const regex = /\$\{([^}]+)\}/g;
    const matches = new Set<string>();
    let match;
    while ((match = regex.exec(text)) !== null) {
      matches.add(match[1]);
    }
    return Array.from(matches).sort();
  };

  const variables = extractVariables(content);

  // Highlight template variables in the content
  const highlightContent = (text: string): React.ReactNode => {
    const parts = text.split(/(\$\{[^}]+\})/g);
    return parts.map((part, index) => {
      if (part.startsWith('${') && part.endsWith('}')) {
        return (
          <span
            key={index}
            className="bg-amber-100 text-amber-800 px-1 rounded font-mono text-sm"
          >
            {part}
          </span>
        );
      }
      return <span key={index}>{part}</span>;
    });
  };

  const agentLabels: Record<string, string> = {
    system_analysis: 'System Analysis',
    prd: 'PRD',
    tdd: 'TDD',
    rud: 'RUD',
    verification: 'Verification',
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <FileText className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
              <p className="text-sm text-slate-500">
                {agentLabels[agentType] || agentType} &bull; {sectionId}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors",
                copied
                  ? "bg-green-100 text-green-700"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              )}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copy
                </>
              )}
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-slate-500" />
            </button>
          </div>
        </div>

        {/* Variables Panel */}
        {variables.length > 0 && (
          <div className="border-b border-slate-200">
            <button
              onClick={() => setShowVariables(!showVariables)}
              className="w-full flex items-center gap-2 px-4 py-3 text-left hover:bg-slate-50 transition-colors"
            >
              {showVariables ? (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-400" />
              )}
              <Code className="w-4 h-4 text-slate-400" />
              <span className="text-sm font-medium text-slate-700">
                Template Variables ({variables.length})
              </span>
            </button>
            {showVariables && (
              <div className="px-4 pb-3">
                <div className="flex flex-wrap gap-2">
                  {variables.map((variable) => (
                    <span
                      key={variable}
                      className="px-2 py-1 bg-amber-50 border border-amber-200 text-amber-800 rounded text-xs font-mono"
                    >
                      ${'{'}
                      {variable}
                      {'}'}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  These variables are replaced with actual values at runtime based on the platform being documented.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-auto p-4">
          <div className="bg-slate-50 rounded-lg p-4 font-mono text-sm leading-relaxed whitespace-pre-wrap">
            {highlightContent(content)}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-slate-200 bg-slate-50">
          <p className="text-xs text-slate-500">
            This is the default prompt template. Create a custom configuration to modify it.
          </p>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
