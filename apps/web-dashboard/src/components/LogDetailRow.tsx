import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  FileText,
  GitBranch,
  Link2,
  Server,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import type { NormalizedLogDocument } from '@csla/shared';

export interface LogDetailRowProps {
  doc: NormalizedLogDocument;
  colSpan: number;
  onFilterByTraceId: (traceId: string) => void;
  onFilterByHost: (host: string) => void;
  onFilterByService: (serviceName: string) => void;
}

function renderMaskedText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*\*)/g);
  return parts.map((part, i) =>
    part === '***' ? (
      <span
        key={i}
        className="inline-block rounded bg-brand-teal/15 border border-brand-teal/40 px-1 py-0 text-brand-teal font-bold"
        title="Thông tin nhạy cảm đã được che tự động"
      >
        ***
      </span>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    ),
  );
}

/**
 * Recessed Soft UI Inset panel (`.neu-inset`) displaying full Stack Trace / JSON payload
 * and the 1-click `Filter by trace_id` button (Click 2 -> Click 3 of BR-12 / NFR-09).
 */
export const LogDetailRow: React.FC<LogDetailRowProps> = ({
  doc,
  colSpan,
  onFilterByTraceId,
  onFilterByHost,
  onFilterByService,
}) => {
  const [activeTab, setActiveTab] = useState<'details' | 'json'>('details');
  const [copiedKey, setCopiedKey] = useState<'json' | 'deeplink' | null>(null);

  const formattedJson = useMemo(() => JSON.stringify(doc, null, 2), [doc]);

  const stackLines = useMemo(() => {
    const metaStack =
      doc.metadata && typeof doc.metadata.stack_trace === 'string'
        ? doc.metadata.stack_trace
        : null;
    const combined = metaStack && !doc.message.includes(metaStack)
      ? `${doc.message}\n${metaStack}`
      : doc.message;
    return combined.split(/\r?\n/);
  }, [doc.message, doc.metadata]);

  const isMultilineStack =
    stackLines.length > 1 || /\bat\s+\S+\(/.test(doc.message) || /Exception|Error:/i.test(doc.message);

  const extraMetadataEntries = useMemo(() => {
    if (!doc.metadata || typeof doc.metadata !== 'object') return [];
    return Object.entries(doc.metadata).filter(
      ([key, val]) => key !== 'stack_trace' && val !== undefined && val !== null && val !== '',
    );
  }, [doc.metadata]);

  const handleCopy = async (kind: 'json' | 'deeplink') => {
    try {
      if (kind === 'json') {
        await navigator.clipboard.writeText(formattedJson);
      } else {
        const params = new URLSearchParams({
          host: doc.host,
          service: doc.service_name,
          severity: doc.severity,
          trace_id: doc.trace_id,
        });
        const url = `${window.location.origin}/logs?${params.toString()}`;
        await navigator.clipboard.writeText(url);
      }
      setCopiedKey(kind);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard API may be unavailable on non-HTTPS contexts
    }
  };

  return (
    <tr className="bg-neu-bg/60">
      <td colSpan={colSpan} className="p-3 sm:p-4">
        <div className="neu-inset p-4 space-y-3.5">
          {/* Thanh công cụ thao tác nhanh */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-neu-border/80">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onFilterByTraceId(doc.trace_id)}
                className="neu-btn-primary py-1.5 px-3.5 text-xs"
                title="Truy vết toàn bộ chuỗi xử lý liên dịch vụ theo mã trace_id này"
              >
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lọc theo trace_id</span>
              </button>

              <button
                type="button"
                onClick={() => onFilterByHost(doc.host)}
                className="neu-btn py-1.5 px-3 text-xs"
              >
                <Server className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lọc máy chủ</span>
              </button>

              <button
                type="button"
                onClick={() => onFilterByService(doc.service_name)}
                className="neu-btn py-1.5 px-3 text-xs"
              >
                <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lọc dịch vụ</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopy('deeplink')}
                className="neu-btn py-1.5 px-3 text-xs"
              >
                {copiedKey === 'deeplink' ? (
                  <Check className="h-3.5 w-3.5 text-brand-teal" aria-hidden="true" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedKey === 'deeplink' ? 'Đã sao chép liên kết' : 'Sao chép liên kết'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopy('json')}
                className="neu-btn py-1.5 px-3 text-xs"
              >
                {copiedKey === 'json' ? (
                  <Check className="h-3.5 w-3.5 text-brand-teal" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedKey === 'json' ? 'Đã sao chép JSON' : 'Sao chép JSON'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                  doc.raw_masked
                    ? 'bg-brand-teal/10 text-brand-teal border-brand-teal/40'
                    : 'bg-sev-warnBg text-sev-warnText border-sev-warnBorder/50'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {doc.raw_masked ? 'Đã ẩn danh dữ liệu nhạy cảm' : 'Chưa ẩn danh'}
              </span>

              <div className="inline-flex rounded-xl bg-neu-surface p-0.5 shadow-neu-sm border border-white/80">
                <button
                  type="button"
                  onClick={() => setActiveTab('details')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    activeTab === 'details'
                      ? 'bg-brand-navy text-white'
                      : 'text-ink-secondary hover:text-brand-navy'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Chi tiết &amp; Stack Trace</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('json')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    activeTab === 'json'
                      ? 'bg-brand-navy text-white'
                      : 'text-ink-secondary hover:text-brand-navy'
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dữ liệu JSON</span>
                </button>
              </div>
            </div>
          </div>

          {activeTab === 'details' ? (
            <div className="space-y-3">
              {/* Dải định danh gọn (không lặp lại toàn bộ 4 thẻ lớn đã có ở dòng bảng) */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl bg-neu-surface/80 border border-white/80 px-3.5 py-2 text-xs">
                <span className="text-ink-muted">
                  Mã truy vết:{' '}
                  <strong className="font-mono text-brand-navy break-all">{doc.trace_id}</strong>
                </span>
                {doc.error_code && (
                  <span className="text-ink-muted">
                    Mã lỗi:{' '}
                    <strong className="font-mono text-sev-fatalText">{doc.error_code}</strong>
                  </span>
                )}
                <span className="text-ink-muted">
                  Thời điểm (ISO-8601):{' '}
                  <strong className="font-mono text-ink-primary tabular-nums">
                    {doc['@timestamp']}
                  </strong>
                </span>
              </div>

              {/* Khung nội dung chi tiết & Stack Trace */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                  <span>
                    {isMultilineStack
                      ? 'Chi tiết Stack Trace & Thông điệp lỗi'
                      : 'Nội dung nhật ký đầy đủ'}
                  </span>
                  <span className="font-mono text-ink-muted">{stackLines.length} dòng</span>
                </div>
                <div className="rounded-xl bg-[#DFE7F1] border border-neu-border p-3.5 max-h-72 overflow-auto font-mono text-xs leading-relaxed text-ink-primary">
                  {stackLines.map((line, lineIdx) => {
                    const isHeadline =
                      lineIdx === 0 && (doc.severity === 'FATAL' || doc.severity === 'CRITICAL' || doc.severity === 'ERROR');
                    const isFrame = /^\s*at\s+/.test(line);
                    return (
                      <div
                        key={lineIdx}
                        className={`whitespace-pre-wrap break-words ${
                          isHeadline
                            ? 'font-bold text-sev-fatalText'
                            : isFrame
                              ? 'pl-3 text-ink-secondary'
                              : 'text-ink-primary'
                        }`}
                      >
                        <span className="inline-block w-7 select-none text-[10px] text-ink-muted tabular-nums">
                          {lineIdx + 1}
                        </span>
                        {renderMaskedText(line)}
                      </div>
                    );
                  })}
                </div>
              </div>

              {extraMetadataEntries.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                    Thông tin bổ sung
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {extraMetadataEntries.map(([key, value]) => (
                      <span
                        key={key}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-neu-surface/85 border border-white/80 px-2.5 py-1 font-mono text-[11px]"
                      >
                        <span className="text-ink-muted">{key}:</span>
                        <span className="font-semibold text-ink-primary break-all">
                          {renderMaskedText(
                            typeof value === 'object' ? JSON.stringify(value) : String(value),
                          )}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <pre className="rounded-xl bg-[#DFE7F1] border border-neu-border p-3.5 max-h-80 overflow-auto font-mono text-xs leading-relaxed text-ink-primary whitespace-pre-wrap break-words">
              {formattedJson}
            </pre>
          )}
        </div>
      </td>
    </tr>
  );
};
