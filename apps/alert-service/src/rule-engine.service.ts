import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type Redis from 'ioredis';
import {
  AlertChannelType,
  AlertRuleContract,
  LogSeverity,
  REDIS_KEYS,
} from '@csla/shared';
import { PrismaService } from './infrastructure/clients/prisma.service';
import { RedisService } from './infrastructure/clients/redis.service';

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
 * In-memory Rule Engine (STR-005) & Redis Pub/Sub Hot-Reload Observer (STR-010 / BR-11).
 * Caches active `alert_rules` in RAM for sub-millisecond evaluation, tracks
 * sliding-window hit timestamps for threshold-based rules, and subscribes to
 * Redis channel `rules:updated` on a dedicated duplicated connection for 0s-downtime reload.
 */
@Injectable()
export class RuleEngineService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RuleEngineService.name);
  private rules: AlertRuleContract[] = [];
  private readonly windowCounters = new Map<string, number[]>();
  private subscriber: Redis | null = null;
  private reloadCount = 0;
  private lastReloadAt: string | null = null;
  private reloading = false;
  private pendingReload = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.reloadRules('startup');
    await this.startHotReloadSubscriber();
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.subscriber) return;
    const sub = this.subscriber;
    this.subscriber = null;
    try {
      await sub.unsubscribe(REDIS_KEYS.RULES_UPDATED_CHANNEL);
      await sub.quit();
    } catch {
      sub.disconnect();
    }
  }

  /**
   * Reload enabled alert rules from PostgreSQL into RAM (0s downtime; used on startup & STR-010 Pub/Sub).
   * Coalesces burst reload signals cleanly without blocking Kafka Hot Path evaluation.
   */
  async reloadRules(trigger = 'manual'): Promise<number> {
    if (this.reloading) {
      this.pendingReload = true;
      return this.rules.length;
    }

    this.reloading = true;
    const startedAt = Date.now();
    try {
      const dbRules = await this.prisma.alertRule.findMany({
        where: { isEnabled: true },
        orderBy: { createdAt: 'asc' },
      });

      // Atomic reference swap so in-flight evaluate() calls on RAM never see a half-populated list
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

      this.reloadCount += 1;
      this.lastReloadAt = new Date().toISOString();
      const elapsedMs = Date.now() - startedAt;

      this.logger.log(
        `Hot-reloaded ${this.rules.length} active alert_rules into RAM in ${elapsedMs}ms (0s downtime, trigger=${trigger}, reloadCount=${this.reloadCount})`,
      );
      return this.rules.length;
    } finally {
      this.reloading = false;
      if (this.pendingReload) {
        this.pendingReload = false;
        void this.reloadRules('coalesced-pubsub');
      }
    }
  }

  private async startHotReloadSubscriber(): Promise<void> {
    try {
      // Dedicated Redis client required because ioredis enters subscriber-only mode after subscribe()
      const sub = this.redisService.client.duplicate();
      this.subscriber = sub;

      sub.on('error', (err) => {
        this.logger.warn(`Redis hot-reload subscriber error: ${err.message}`);
      });

      sub.on('message', (channel: string, rawMessage: string) => {
        if (channel !== REDIS_KEYS.RULES_UPDATED_CHANNEL) return;
        let triggerDesc = 'pubsub';
        try {
          const parsed = JSON.parse(rawMessage) as {
            action?: string;
            ruleName?: string;
          };
          if (parsed.action || parsed.ruleName) {
            triggerDesc = `pubsub:${parsed.action || 'UPDATED'}:${parsed.ruleName || 'rule'}`;
          }
        } catch {
          triggerDesc = `pubsub:${rawMessage.slice(0, 64)}`;
        }

        void this.reloadRules(triggerDesc).catch((err: Error) => {
          this.logger.error(
            `Failed hot-reloading alert_rules after Redis Pub/Sub event: ${err.message}`,
          );
        });
      });

      await sub.subscribe(REDIS_KEYS.RULES_UPDATED_CHANNEL);
      this.logger.log(
        `Subscribed to Redis Pub/Sub channel '${REDIS_KEYS.RULES_UPDATED_CHANNEL}' for 0s-downtime rule hot-reload (STR-010)`,
      );
    } catch (error) {
      this.logger.error(
        `Unable to initialize Redis Pub/Sub hot-reload subscriber: ${(error as Error).message}`,
      );
    }
  }

  getStats(): {
    activeRuleCount: number;
    reloadCount: number;
    lastReloadAt: string | null;
    pubSubSubscribed: boolean;
  } {
    return {
      activeRuleCount: this.rules.length,
      reloadCount: this.reloadCount,
      lastReloadAt: this.lastReloadAt,
      pubSubSubscribed: this.subscriber !== null,
    };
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
