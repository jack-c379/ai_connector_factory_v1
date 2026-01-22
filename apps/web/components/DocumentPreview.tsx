'use client';

import { useState } from 'react';
import { Copy, Check, Download, FileText, Code, BookOpen, ShieldCheck, List, ChevronDown, ChevronRight, Wrench } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AgentType, AGENT_LABELS, AgentResult, AgentResultSection } from '@/lib/types';
import { MarkdownRenderer } from './MarkdownRenderer';

// Use Section type for internal processing
type Section = AgentResultSection;

interface DocumentPreviewProps {
  results: {
    system_analysis?: AgentResult;
    prd?: AgentResult;
    tdd?: AgentResult;
    rud?: AgentResult;
    verification?: AgentResult;
  };
}

// Helper to normalize sections to array format
function normalizeSections(result: AgentResult | undefined): Section[] {
  if (!result) return [];

  // New format: sections is an array
  if (Array.isArray(result.sections)) {
    return (result.sections as Section[]).sort((a, b) => a.order - b.order);
  }

  // Old format: sections is an object with string keys
  const sections = result.sections as Record<string, string>;
  if (sections && typeof sections === 'object' && !Array.isArray(sections)) {
    return Object.entries(sections).map(([id, content], index) => ({
      id,
      title: id.replace(/_/g, ' '),
      content: typeof content === 'string' ? content : String(content),
      order: index,
    }));
  }

  return [];
}

const AGENT_ICONS: Record<AgentType, typeof FileText> = {
  system_analysis: BookOpen,
  prd: FileText,
  tdd: Code,
  rud: Wrench,
  verification: ShieldCheck,
};

// Helper to generate slug from section title
function generateSectionSlug(title: string): string {
  return `section-${title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim()}`;
}

// Master Table of Contents Component
interface MasterTocProps {
  sections: Section[];
}

function MasterTableOfContents({ sections }: MasterTocProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  if (sections.length === 0) return null;

  const scrollToSection = (slug: string) => {
    const element = document.getElementById(slug);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="mx-4 mt-4 mb-2 bg-gradient-to-r from-slate-50 to-blue-50 rounded-xl border border-slate-200 overflow-hidden shadow-sm">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-4 py-3 flex items-center justify-between bg-gradient-to-r from-slate-100 to-blue-100 hover:from-slate-200 hover:to-blue-200 transition-colors"
      >
        <div className="flex items-center gap-2">
          <List className="w-5 h-5 text-blue-600" />
          <span className="font-semibold text-slate-800">Document Sections</span>
          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
            {sections.length} sections
          </span>
        </div>
        {isExpanded ? (
          <ChevronDown className="w-5 h-5 text-slate-500" />
        ) : (
          <ChevronRight className="w-5 h-5 text-slate-500" />
        )}
      </button>

      {isExpanded && (
        <nav className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {sections.map((section, index) => (
              <button
                key={section.id}
                onClick={() => scrollToSection(generateSectionSlug(section.title))}
                className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white hover:shadow-sm transition-all text-left group"
              >
                <span className="flex-shrink-0 w-7 h-7 rounded-full bg-blue-100 text-blue-700 text-sm font-semibold flex items-center justify-center group-hover:bg-blue-500 group-hover:text-white transition-colors">
                  {index + 1}
                </span>
                <span className="text-sm text-slate-700 group-hover:text-slate-900 font-medium truncate">
                  {section.title}
                </span>
              </button>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}

export function DocumentPreview({ results }: DocumentPreviewProps) {
  const [activeAgent, setActiveAgent] = useState<AgentType | null>(() => {
    if (results.system_analysis) return 'system_analysis';
    if (results.prd) return 'prd';
    if (results.tdd) return 'tdd';
    if (results.verification) return 'verification';
    return null;
  });
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  const availableAgents = (Object.keys(results) as AgentType[]).filter(
    key => results[key]
  );

  const activeResult = activeAgent ? results[activeAgent] : null;

  const copyToClipboard = async (content: string, sectionName: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedSection(sectionName);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const downloadMarkdown = (agentType: AgentType) => {
    const result = results[agentType];
    if (!result) return;

    const sections = normalizeSections(result);
    const content = sections
      .map(section => `# ${section.title}\n\n${section.content}`)
      .join('\n\n---\n\n');

    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${AGENT_LABELS[agentType].toLowerCase().replace(/\s+/g, '-')}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadAll = () => {
    availableAgents.forEach(agent => downloadMarkdown(agent));
  };

  if (availableAgents.length === 0) {
    return (
      <div className="bg-white rounded-lg border border-slate-200 p-8 text-center">
        <p className="text-slate-500">No documents generated yet</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
      {/* Tab Header */}
      <div className="flex border-b border-slate-200">
        <div className="flex-1 flex">
          {availableAgents.map(agent => {
            const Icon = AGENT_ICONS[agent];
            return (
              <button
                key={agent}
                onClick={() => setActiveAgent(agent)}
                className={cn(
                  'px-4 py-3 flex items-center gap-2 border-b-2 -mb-px transition-colors',
                  activeAgent === agent
                    ? 'border-primary text-primary bg-primary/5'
                    : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                )}
              >
                <Icon className="w-4 h-4" />
                <span className="text-sm font-medium">{AGENT_LABELS[agent]}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center px-4 gap-2">
          <button
            onClick={downloadAll}
            className="px-3 py-1.5 text-sm text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download All
          </button>
        </div>
      </div>

      {/* Content */}
      {activeResult && (
        <>
          {/* Master Table of Contents */}
          <MasterTableOfContents sections={normalizeSections(activeResult)} />

          <div className="divide-y divide-slate-100">
            {normalizeSections(activeResult).map((section, index) => (
              <div
                key={section.id}
                id={generateSectionSlug(section.title)}
                className="p-4 scroll-mt-4"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <span className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-500 text-white text-sm font-bold flex items-center justify-center">
                      {index + 1}
                    </span>
                    <h3 className="font-semibold text-lg text-slate-900">
                      {section.title}
                    </h3>
                  </div>
                  <button
                    onClick={() => copyToClipboard(section.content, section.id)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded transition-colors"
                    title="Copy section"
                  >
                    {copiedSection === section.id ? (
                      <Check className="w-4 h-4 text-green-500" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <div className="prose prose-sm prose-slate max-w-none pl-11">
                  <MarkdownRenderer content={section.content} />
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Stats Footer */}
      {activeResult && (
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-sm text-slate-500">
          <span>
            {normalizeSections(activeResult).length} sections
            {activeResult.totalSections &&
              ` of ${activeResult.totalSections}`}
          </span>
          <span>
            {(activeResult.totalTokens || 0).toLocaleString()} tokens
          </span>
        </div>
      )}
    </div>
  );
}
