import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { AlertChannelType, AlertRuleContract, LogSeverity } from '@csla/shared';
import { PrismaService } from './infrastructure/clients/prisma.service';

/**
 * Lightweight in-memory decoded log structure used exclusively on Hot Path RAM (ADR-02).
 */
export interface HotPathLogEvent {
  timestamp: string;
  originEpochMs: number;
  host: string;
  serviceName: string;
  severity: LogSeverity;
  traceId: string;
  errorCode: string | null;
  message: string;
}

/**
 * In-memory Rule Engine (STR-005).
 * Caches active `alert_rules` in RAM for sub-millisecond evaluation and tracks
 * sliding-window hit timestamps for threshold-based rules (e.g., HTTP 5xx >= 5 in 60s).
 */
@Injectable()
export class RuleEngineService implements OnModuleInit {
  private readonly logger = new Logger(RuleEngineService.name);
  private rules: AlertRuleContract[] = [];
  private readonly windowCounters = new Map<string, number[]>();

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    await this.reloadRules();
  }

  /**
   * Reload enabled alert rules from PostgreSQL into RAM (0s downtime; also used by STR-010 Pub/Sub).
   */
  async reloadRules(): Promise<number> {
    const dbRules = await this.prisma.alertRule.findMany({
      where: { isEnabled: true },
      orderBy: { createdAt: 'asc' },
    });

    this.rules = dbRules.map((r) => ({
      id: r.id,
      ruleName: r.ruleName,
      conditionExpr: r.conditionExpr,
      severity: this.normalizeSeverity(r.severity),
      threshold: Math.max(1, r.threshold),
      windowSeconds: Math.max(1, r.windowSeconds),
      notifyChannel: this.normalizeChannel(r.notifyChannel),
      isEnabled: r.isEnabled,
    }));

    this.logger.log(`Loaded ${this.rules.length} active alert_rules into RAM cache`);
    return this.rules.length;
  }

  getActiveRules(): readonly AlertRuleContract[] {
    return this.rules;
  }

  /**
   * Evaluates a decoded Hot Path log event against all cached rules in RAM.
   * Returns all triggered rules whose condition AND sliding-window threshold are satisfied.
   */
  evaluate(event: HotPathLogEvent): AlertRuleContract[] {
    const matched: AlertRuleContract[] = [];
    const nowMs = Date.now();

    for (const rule of this.rules) {
      if (!rule.isEnabled) continue;
      if (!this.matchesCondition(event, rule)) continue;

      if (rule.threshold <= 1) {
        matched.push(rule);
        continue;
      }

      // Sliding window counter for threshold > 1 (e.g., HTTP 5xx >= 5 within windowSeconds)
      const counterKey = `${rule.id}:${event.serviceName}:${event.errorCode || event.severity}`;
      const cutoff = nowMs - rule.windowSeconds * 1000;
      const timestamps = this.windowCounters.get(counterKey) || [];
      const recent = timestamps.filter((ts) => ts >= cutoff);
      recent.push(nowMs);
      this.windowCounters.set(counterKey, recent);

      if (recent.length >= rule.threshold) {
        matched.push(rule);
      }
    }

    // Periodic lightweight cleanup to keep RAM strictly bounded under 100k events/min
    if (this.windowCounters.size > 2000) {
      this.pruneWindowCounters(nowMs);
    }

    return matched;
  }

  /**
   * Evaluates safe boolean expressions such as:
   * - `severity == 'FATAL' OR error_code == 'ERR_PAYMENT_TIMEOUT'`
   * - `severity == 'ERROR' AND error_code LIKE 'HTTP_5%'`
   */
  matchesCondition(event: HotPathLogEvent, rule: AlertRuleContract): boolean {
    const expr = (rule.conditionExpr || '').trim();
    if (!expr) {
      return event.severity === rule.severity;
    }

    // Split top-level OR clauses (any OR clause true -> match)
    const orClauses = expr.split(/\s+OR\s+/i);
    for (const orClause of orClauses) {
      // Split AND predicates inside each OR clause (all AND clauses must be true)
      const andClauses = orClause.split(/\s+AND\s+/i);
      const allTrue = andClauses.every((clause) => this.evaluateAtomicPredicate(event, clause.trim()));
      if (allTrue) {
        return true;
      }
    }
    return false;
  }

  private evaluateAtomicPredicate(event: HotPathLogEvent, rawClause: string): boolean {
    const clause = rawClause.replace(/^\(+|\)+$/g, '').trim();
    if (!clause) return false;

    const match = clause.match(
      /^([a-zA-Z_][a-zA-Z0-9_]*)\s*(==|=|!=|LIKE|CONTAINS)\s*['"]([^'"]*)['"]$/i,
    );
    if (!match) {
      // Fallback: substring match against message/error_code
      const lower = clause.toLowerCase();
      return (
        event.message.toLowerCase().includes(lower) ||
        (event.errorCode || '').toLowerCase().includes(lower)
      );
    }

    const fieldName = match[1].toLowerCase();
    const operator = match[2].toUpperCase();
    const expected = match[3];
    const actual = this.extractField(event, fieldName);

    switch (operator) {
      case '==':
      case '=':
        return actual.toUpperCase() === expected.toUpperCase();
      case '!=':
        return actual.toUpperCase() !== expected.toUpperCase();
      case 'CONTAINS':
        return actual.toLowerCase().includes(expected.toLowerCase());
      case 'LIKE': {
        const escaped = expected
          .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          .replace(/%/g, '.*')
          .replace(/_/g, '.');
        return new RegExp(`^${escaped}$`, 'i').test(actual);
      }
      default:
        return false;
    }
  }

  private extractField(event: HotPathLogEvent, fieldName: string): string {
    switch (fieldName) {
      case 'severity':
      case 'level':
        return event.severity;
      case 'error_code':
      case 'errorcode':
        return event.errorCode || '';
      case 'service_name':
      case 'service':
        return event.serviceName;
      case 'host':
        return event.host;
      case 'trace_id':
        return event.traceId;
      case 'message':
        return event.message;
      default:
        return '';
    }
  }

  private pruneWindowCounters(nowMs: number): void {
    const maxCutoff = nowMs - 300_000;
    for (const [key, list] of this.windowCounters.entries()) {
      const kept = list.filter((ts) => ts >= maxCutoff);
      if (kept.length === 0) {
        this.windowCounters.delete(key);
      } else {
        this.windowCounters.set(key, kept);
      }
    }
  }

  private normalizeSeverity(value: string): LogSeverity {
    const upper = (value || 'ERROR').toUpperCase();
    if (upper === 'INFO' || upper === 'WARN' || upper === 'ERROR' || upper === 'CRITICAL' || upper === 'FATAL') {
      return upper;
    }
    return 'ERROR';
  }

  private normalizeChannel(value: string): AlertChannelType {
    const upper = (value || 'TELEGRAM').toUpperCase();
    if (upper === 'EMAIL' || upper === 'BOTH' || upper === 'TELEGRAM') {
      return upper;
    }
    return 'TELEGRAM';
  }
}
