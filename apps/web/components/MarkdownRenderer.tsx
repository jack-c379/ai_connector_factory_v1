'use client';

import { useEffect, useRef, useState, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import mermaid from 'mermaid';
import { List, Play } from 'lucide-react';
import { isTestableCode } from '@/lib/utils/parseApiCode';
import { useAPITester } from '@/lib/hooks/useAPITester';
import { APITesterModal } from '@/components/APITesterModal';

// Initialize mermaid with a nice theme
mermaid.initialize({
  startOnLoad: false,
  suppressErrorRendering: true, // Don't render error SVGs into the DOM
  theme: 'base',
  themeVariables: {
    primaryColor: '#3b82f6',
    primaryTextColor: '#1e293b',
    primaryBorderColor: '#93c5fd',
    lineColor: '#64748b',
    secondaryColor: '#f1f5f9',
    tertiaryColor: '#e2e8f0',
    fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif',
  },
  flowchart: {
    curve: 'basis',
    padding: 20,
  },
  sequence: {
    actorMargin: 50,
    messageMargin: 40,
  },
});

// Helper to generate slug from text
function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
}

// Extract headings from markdown content
interface TocItem {
  level: number;
  text: string;
  slug: string;
}

function extractHeadings(content: string): TocItem[] {
  const headingRegex = /^(#{1,4})\s+(.+)$/gm;
  const headings: TocItem[] = [];
  let match;

  while ((match = headingRegex.exec(content)) !== null) {
    const level = match[1].length;
    const text = match[2].trim();
    headings.push({
      level,
      text,
      slug: generateSlug(text),
    });
  }

  return headings;
}

// Table of Contents Component
interface TableOfContentsProps {
  headings: TocItem[];
}

function TableOfContents({ headings }: TableOfContentsProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  if (headings.length === 0) return null;

  const scrollToHeading = (slug: string) => {
    const element = document.getElementById(slug);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="mb-6 bg-slate-50 rounded-xl border border-slate-200 overflow-hidden">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-4 py-3 flex items-center justify-between bg-slate-100 hover:bg-slate-200 transition-colors"
      >
        <div className="flex items-center gap-2">
          <List className="w-4 h-4 text-slate-600" />
          <span className="font-medium text-slate-700">Table of Contents</span>
          <span className="text-xs text-slate-500">({headings.length} sections)</span>
        </div>
        <span className="text-slate-400 text-sm">{isExpanded ? '−' : '+'}</span>
      </button>

      {isExpanded && (
        <nav className="p-4">
          <ul className="space-y-1">
            {headings.map((heading, index) => (
              <li
                key={`${heading.slug}-${index}`}
                style={{ paddingLeft: `${(heading.level - 1) * 16}px` }}
              >
                <button
                  onClick={() => scrollToHeading(heading.slug)}
                  className={`text-left w-full px-2 py-1 rounded hover:bg-slate-200 transition-colors text-sm ${
                    heading.level === 1
                      ? 'font-semibold text-slate-800'
                      : heading.level === 2
                      ? 'font-medium text-slate-700'
                      : 'text-slate-600'
                  }`}
                >
                  {heading.text}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}

interface MermaidDiagramProps {
  chart: string;
}

// Sanitize Mermaid diagram content to handle special characters
// Escapes square brackets in URL parameters (e.g., page[size]) that break Mermaid parsing
function sanitizeMermaidChart(chart: string): string {
  // Escape square brackets in URL parameter patterns like page[size], filter[name], etc.
  // These commonly appear in API documentation and break Mermaid parsing
  // The #91; and #93; are Mermaid's escape sequences for [ and ]
  return chart.replace(/(\w+)\[(\w+)\]/g, '$1#91;$2#93;');
}

function MermaidDiagram({ chart }: MermaidDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const renderDiagram = async () => {
      if (!containerRef.current) return;

      try {
        const id = `mermaid-${Math.random().toString(36).substr(2, 9)}`;
        // Sanitize the chart before rendering
        const sanitizedChart = sanitizeMermaidChart(chart);
        const { svg: renderedSvg } = await mermaid.render(id, sanitizedChart);

        // Check if Mermaid rendered an error diagram (Mermaid 11.x renders errors as SVGs)
        if (renderedSvg.includes('Syntax error') || renderedSvg.includes('Parse error')) {
          console.warn('Mermaid rendered error diagram, falling back to code view');
          setError('Diagram contains syntax that could not be rendered');
          setSvg('');
        } else {
          setSvg(renderedSvg);
          setError(null);
        }
      } catch (err) {
        console.error('Mermaid rendering error:', err);
        setError('Failed to render diagram');
      }
    };

    renderDiagram();
  }, [chart]);

  if (error) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 my-4">
        <div className="flex items-center gap-2 mb-2">
          <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
          </svg>
          <p className="text-slate-600 text-sm font-medium">Diagram Source</p>
        </div>
        <pre className="text-xs text-slate-700 bg-white p-3 rounded border border-slate-200 overflow-x-auto font-mono">{chart}</pre>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="my-6 p-4 bg-slate-50 rounded-xl border border-slate-200 overflow-x-auto flex justify-center"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export function MarkdownRenderer({ content, className = '' }: MarkdownRendererProps) {
  // Extract headings for TOC
  const headings = useMemo(() => extractHeadings(content || ''), [content]);

  // API Tester
  const apiTester = useAPITester();

  // Handle empty content
  if (!content || content.trim() === '') {
    return (
      <div className={`text-slate-400 italic ${className}`}>
        No content available
      </div>
    );
  }

  // Extract and process mermaid code blocks
  const processedContent = content;

  // Helper to get text content from children
  const getTextContent = (children: React.ReactNode): string => {
    if (typeof children === 'string') return children;
    if (Array.isArray(children)) {
      return children.map(getTextContent).join('');
    }
    if (children && typeof children === 'object' && 'props' in children) {
      return getTextContent((children as { props?: { children?: React.ReactNode } }).props?.children);
    }
    return '';
  };

  return (
    <div className={`markdown-content ${className}`}>
      {/* Table of Contents */}
      <TableOfContents headings={headings} />

      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw]}
        components={{
          // Headings with nice styling and IDs for anchor links
          h1: ({ children }) => {
            const text = getTextContent(children);
            const slug = generateSlug(text);
            return (
              <h1 id={slug} className="text-2xl font-bold text-slate-900 mt-8 mb-4 pb-2 border-b border-slate-200 scroll-mt-4">
                {children}
              </h1>
            );
          },
          h2: ({ children }) => {
            const text = getTextContent(children);
            const slug = generateSlug(text);
            return (
              <h2 id={slug} className="text-xl font-semibold text-slate-800 mt-6 mb-3 flex items-center gap-2 scroll-mt-4">
                <span className="w-1 h-6 bg-blue-500 rounded-full"></span>
                {children}
              </h2>
            );
          },
          h3: ({ children }) => {
            const text = getTextContent(children);
            const slug = generateSlug(text);
            return (
              <h3 id={slug} className="text-lg font-medium text-slate-700 mt-5 mb-2 scroll-mt-4">
                {children}
              </h3>
            );
          },
          h4: ({ children }) => {
            const text = getTextContent(children);
            const slug = generateSlug(text);
            return (
              <h4 id={slug} className="text-base font-medium text-slate-600 mt-4 mb-2 scroll-mt-4">
                {children}
              </h4>
            );
          },

          // Paragraphs
          p: ({ children }) => (
            <p className="text-slate-600 leading-relaxed mb-4">
              {children}
            </p>
          ),

          // Lists
          ul: ({ children }) => (
            <ul className="list-disc list-inside space-y-1 mb-4 text-slate-600 ml-4">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal list-inside space-y-1 mb-4 text-slate-600 ml-4">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="text-slate-600">
              {children}
            </li>
          ),

          // Tables with beautiful styling
          table: ({ children }) => (
            <div className="my-6 overflow-x-auto rounded-lg border border-slate-200 shadow-sm">
              <table className="min-w-full divide-y divide-slate-200">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-slate-50">
              {children}
            </thead>
          ),
          tbody: ({ children }) => (
            <tbody className="bg-white divide-y divide-slate-100">
              {children}
            </tbody>
          ),
          tr: ({ children }) => (
            <tr className="hover:bg-slate-50 transition-colors">
              {children}
            </tr>
          ),
          th: ({ children }) => (
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-4 py-3 text-sm text-slate-600 whitespace-normal">
              {children}
            </td>
          ),

          // Code blocks with Mermaid support
          code: ({ className, children, ...props }) => {
            const match = /language-(\w+)/.exec(className || '');
            const language = match ? match[1] : '';
            const codeString = String(children).replace(/\n$/, '');

            // Check if it's a mermaid diagram
            if (language === 'mermaid') {
              return <MermaidDiagram chart={codeString} />;
            }

            // Inline code
            if (!className) {
              return (
                <code className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded text-sm font-mono">
                  {children}
                </code>
              );
            }

            // Check if code is testable (API call)
            const canTest = isTestableCode(codeString, language);

            // Code block
            return (
              <div className="my-4 rounded-lg overflow-hidden border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between px-4 py-2 bg-slate-800 text-slate-300">
                  <span className="text-xs font-medium uppercase">{language || 'code'}</span>
                  <div className="flex items-center gap-3">
                    {canTest && (
                      <button
                        onClick={() => apiTester.openTester(codeString, language)}
                        className="flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 transition-colors"
                        title="Test this API call"
                      >
                        <Play className="w-3 h-3" />
                        Test
                      </button>
                    )}
                    <button
                      onClick={() => navigator.clipboard.writeText(codeString)}
                      className="text-xs hover:text-white transition-colors"
                    >
                      Copy
                    </button>
                  </div>
                </div>
                <pre className="p-4 bg-slate-900 overflow-x-auto">
                  <code className="text-sm text-slate-100 font-mono">
                    {children}
                  </code>
                </pre>
              </div>
            );
          },

          // Pre tag
          pre: ({ children }) => (
            <>{children}</>
          ),

          // Blockquotes for source citations
          blockquote: ({ children }) => (
            <blockquote className="my-4 pl-4 border-l-4 border-blue-400 bg-blue-50 py-3 pr-4 rounded-r-lg">
              <div className="text-sm text-blue-800">
                {children}
              </div>
            </blockquote>
          ),

          // Strong/Bold text
          strong: ({ children }) => (
            <strong className="font-semibold text-slate-900">{children}</strong>
          ),

          // Links
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:text-blue-800 underline underline-offset-2"
            >
              {children}
            </a>
          ),

          // Horizontal rules
          hr: () => (
            <hr className="my-8 border-t-2 border-slate-200" />
          ),

          // Images
          img: ({ src, alt }) => (
            <img
              src={src}
              alt={alt}
              className="my-4 rounded-lg shadow-md max-w-full h-auto"
            />
          ),
        }}
      >
        {processedContent}
      </ReactMarkdown>

      {/* API Tester Modal */}
      <APITesterModal tester={apiTester} />
    </div>
  );
}
