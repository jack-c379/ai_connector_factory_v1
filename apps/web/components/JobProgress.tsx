'use client';

import { CheckCircle, Circle, Loader2, XCircle, ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { JobProgress as JobProgressType, AgentType, AGENT_LABELS, AGENT_SECTIONS } from '@/lib/types';
import { groupProgressByAgent, calculateProgress } from '@/lib/hooks/useJobProgress';

interface JobProgressProps {
  progress: JobProgressType[];
  documentTypes: AgentType[];
}

const STATUS_ICONS = {
  pending: Circle,
  in_progress: Loader2,
  completed: CheckCircle,
  failed: XCircle,
};

const STATUS_COLORS = {
  pending: 'text-slate-300',
  in_progress: 'text-blue-500',
  completed: 'text-green-500',
  failed: 'text-red-500',
};

export function JobProgress({ progress, documentTypes }: JobProgressProps) {
  const [expandedAgents, setExpandedAgents] = useState<Set<AgentType>>(
    new Set(documentTypes)
  );
  const groupedProgress = groupProgressByAgent(progress);
  const overallProgress = calculateProgress(progress);

  const toggleAgent = (agent: AgentType) => {
    setExpandedAgents(prev => {
      const next = new Set(prev);
      if (next.has(agent)) {
        next.delete(agent);
      } else {
        next.add(agent);
      }
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Overall Progress */}
      <div className="bg-white rounded-lg p-4 border border-slate-200">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm font-medium text-slate-700">Overall Progress</span>
          <span className="text-sm text-slate-500">{overallProgress}%</span>
        </div>
        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-500 ease-out"
            style={{ width: `${overallProgress}%` }}
          />
        </div>
      </div>

      {/* Agent Progress */}
      <div className="space-y-3">
        {documentTypes.map(agentType => {
          const agentProgress = groupedProgress[agentType] || [];
          const sections = AGENT_SECTIONS[agentType];
          const isExpanded = expandedAgents.has(agentType);
          const agentCompletion = agentProgress.length > 0
            ? calculateProgress(agentProgress)
            : 0;

          return (
            <div
              key={agentType}
              className="bg-white rounded-lg border border-slate-200 overflow-hidden"
            >
              {/* Agent Header */}
              <button
                onClick={() => toggleAgent(agentType)}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  )}
                  <span className="font-medium">{AGENT_LABELS[agentType]}</span>
                  <span className="text-xs text-slate-400">
                    {sections.length} sections
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-slate-500">{agentCompletion}%</span>
                  <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all duration-300"
                      style={{ width: `${agentCompletion}%` }}
                    />
                  </div>
                </div>
              </button>

              {/* Section List */}
              {isExpanded && (
                <div className="border-t border-slate-100">
                  {sections.map((sectionName, index) => {
                    const sectionProgress = agentProgress.find(
                      p => p.section_name === sectionName
                    );
                    const status = sectionProgress?.status || 'pending';
                    const Icon = STATUS_ICONS[status];

                    return (
                      <div
                        key={sectionName}
                        className={cn(
                          'px-4 py-2.5 flex items-center gap-3 border-b border-slate-50 last:border-b-0',
                          status === 'in_progress' && 'bg-blue-50/50'
                        )}
                      >
                        <Icon
                          className={cn(
                            'w-4 h-4 flex-shrink-0',
                            STATUS_COLORS[status],
                            status === 'in_progress' && 'animate-spin'
                          )}
                        />
                        <span
                          className={cn(
                            'text-sm',
                            status === 'completed' && 'text-slate-600',
                            status === 'in_progress' && 'text-blue-700 font-medium',
                            status === 'pending' && 'text-slate-400',
                            status === 'failed' && 'text-red-600'
                          )}
                        >
                          {sectionName.replace(/_/g, ' ')}
                        </span>
                        {sectionProgress?.tokens_used && (
                          <span className="ml-auto text-xs text-slate-400">
                            {sectionProgress.tokens_used.toLocaleString()} tokens
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
