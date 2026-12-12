import React from 'react';
import { Layers } from 'lucide-react';
import { SeverityBadge } from './SeverityBadge';

interface PlaceholderPageProps {
  title: string;
  taskCode: string;
  description: string;
}

export const PlaceholderPage: React.FC<PlaceholderPageProps> = ({
  title,
  taskCode,
  description,
}) => {
  return (
    <section className="neu-card p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl neu-inset flex items-center justify-center text-brand-navy">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-ink-primary">{title}</h2>
            <p className="text-sm text-ink-secondary">{description}</p>
          </div>
        </div>
        <span className="neu-inset px-3 py-1.5 font-mono text-xs font-semibold text-brand-navy tabular-nums">
          WBS {taskCode}
        </span>
      </div>

      <div className="neu-inset p-4 space-y-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          CSLA Hybrid Neumorphism Soft UI — Design Tokens Ready
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity="FATAL" />
          <SeverityBadge severity="CRITICAL" />
          <SeverityBadge severity="ERROR" />
          <SeverityBadge severity="WARN" />
          <SeverityBadge severity="INFO" />
        </div>
      </div>
    </section>
  );
};
