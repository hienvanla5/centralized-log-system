import React from 'react';
import { AlertCircle, AlertTriangle, Info, XCircle } from 'lucide-react';
import type { LogSeverity } from '@csla/shared';

interface SeverityBadgeProps {
  severity: LogSeverity | string;
  compact?: boolean;
}

const SEVERITY_STYLES: Record<
  LogSeverity,
  {
    classes: string;
    label: LogSeverity;
  }
> = {
  FATAL: {
    classes: 'bg-sev-fatalBg text-sev-fatalText border-sev-fatalBorder/60',
    label: 'FATAL',
  },
  CRITICAL: {
    classes: 'bg-sev-criticalBg text-sev-criticalText border-sev-criticalBorder/60',
    label: 'CRITICAL',
  },
  ERROR: {
    classes: 'bg-sev-errorBg text-sev-errorText border-sev-errorBorder/50',
    label: 'ERROR',
  },
  WARN: {
    classes: 'bg-sev-warnBg text-sev-warnText border-sev-warnBorder/50',
    label: 'WARN',
  },
  INFO: {
    classes: 'bg-sev-infoBg text-sev-infoText border-sev-infoBorder/40',
    label: 'INFO',
  },
};

export const SeverityBadge: React.FC<SeverityBadgeProps> = ({ severity, compact = false }) => {
  const normalized = (severity?.toUpperCase() || 'INFO') as LogSeverity;
  const style = SEVERITY_STYLES[normalized] ?? SEVERITY_STYLES.INFO;

  const renderIcon = () => {
    switch (normalized) {
      case 'FATAL':
        return (
          <span
            className="inline-block h-2 w-2 rounded-full bg-sev-fatalBorder animate-pulse"
            aria-hidden="true"
          />
        );
      case 'CRITICAL':
        return <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      case 'ERROR':
        return <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      case 'WARN':
        return <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      default:
        return <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    }
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border font-mono font-semibold tracking-wide ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${style.classes}`}
    >
      {renderIcon()}
      <span>{style.label}</span>
    </span>
  );
};
