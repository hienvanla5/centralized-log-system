import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import {
  AlertRuleContract,
  PiiMasker,
  REDIS_KEYS,
  REDIS_TTL_SECONDS,
} from '@csla/shared';
import { PrismaService } from './infrastructure/clients/prisma.service';
import { RedisService } from './infrastructure/clients/redis.service';
import { HotPathLogEvent } from './rule-engine.service';

export interface DedupDecision {
  shouldNotify: boolean;
  incidentId: string;
  incidentCount: number;
  lockKey: string;
  ttlSeconds: number;
}

/**
 * Atomic Redis Deduplication & PostgreSQL Incident Grouping Service (STR-006 / Figure 3.6 / BR-03).
 *
 * Concurrency guarantee (zero lost increments & zero duplicate alerts under burst):
 * 1. Generate `candidateId = randomUUID()` BEFORE calling Redis.
 * 2. Execute atomic `SET incident:{ruleId}:{service}:{errorCodeOrSeverity} <candidateId> EX <ttl> NX`.
 * 3. Winner (`OK`): becomes sole notifier (`shouldNotify = true`) and runs atomic PostgreSQL
 *    `INSERT ... ON CONFLICT (id) DO UPDATE SET incident_count = incidents.incident_count + 1`.
 * 4. Duplicates (`NULL`): fetch `existingId = GET lockKey` and run the exact same atomic PostgreSQL
 *    `INSERT ... ON CONFLICT (id) DO UPDATE`, returning `shouldNotify = false` so 0 extra alerts fire.
 */
@Injectable()
export class DedupService {
  private readonly logger = new Logger(DedupService.name);

  constructor(
    private readonly redis: RedisService,
    private readonly prisma: PrismaService,
  ) {}

  buildLockKey(rule: AlertRuleContract, event: HotPathLogEvent): string {
    const discriminator = event.errorCode || event.severity;
    return `${REDIS_KEYS.INCIDENT_LOCK_PREFIX}${rule.id}:${event.serviceName}:${discriminator}`;
  }

  async processMatchedEvent(
    rule: AlertRuleContract,
    event: HotPathLogEvent,
  ): Promise<DedupDecision> {
    const lockKey = this.buildLockKey(rule, event);
    const ttlSeconds = rule.windowSeconds || REDIS_TTL_SECONDS.ALERT_DEDUP;
    const candidateId = randomUUID();

    // Step 1: Atomic Redis lock (SET key value EX ttl NX)
    const acquired = await this.redis.client.set(
      lockKey,
      candidateId,
      'EX',
      ttlSeconds,
      'NX',
    );

    const maskedMessage = PiiMasker.maskText(event.message).slice(0, 2000);

    if (acquired === 'OK') {
      // Branch A: New incident inside the 60s window -> create/upsert and trigger alert
      const incidentCount = await this.upsertIncidentAtomic({
        incidentId: candidateId,
        ruleId: rule.id,
        serviceName: event.serviceName,
        host: event.host,
        errorCode: event.errorCode,
        traceId: event.traceId,
        message: maskedMessage,
      });

      this.logger.log(
        `[Dedup NEW] Lock acquired (${lockKey}, TTL=${ttlSeconds}s) -> Incident ${candidateId} (count=${incidentCount})`,
      );

      return {
        shouldNotify: true,
        incidentId: candidateId,
        incidentCount,
        lockKey,
        ttlSeconds,
      };
    }

    // Branch B: Lock already exists -> fetch active incidentId and increment count ONLY
    let existingIncidentId = await this.redis.client.get(lockKey);
    if (!existingIncidentId) {
      // Rare race: lock expired right between NX fail and GET -> retry once
      const retryAcquired = await this.redis.client.set(
        lockKey,
        candidateId,
        'EX',
        ttlSeconds,
        'NX',
      );
      if (retryAcquired === 'OK') {
        const incidentCount = await this.upsertIncidentAtomic({
          incidentId: candidateId,
          ruleId: rule.id,
          serviceName: event.serviceName,
          host: event.host,
          errorCode: event.errorCode,
          traceId: event.traceId,
          message: maskedMessage,
        });
        return {
          shouldNotify: true,
          incidentId: candidateId,
          incidentCount,
          lockKey,
          ttlSeconds,
        };
      }
      existingIncidentId = (await this.redis.client.get(lockKey)) || candidateId;
    }

    const incidentCount = await this.upsertIncidentAtomic({
      incidentId: existingIncidentId,
      ruleId: rule.id,
      serviceName: event.serviceName,
      host: event.host,
      errorCode: event.errorCode,
      traceId: event.traceId,
      message: maskedMessage,
    });

    return {
      shouldNotify: false,
      incidentId: existingIncidentId,
      incidentCount,
      lockKey,
      ttlSeconds,
    };
  }

  /**
   * Single-statement atomic PostgreSQL UPSERT preventing P2002 or lost increments
   * even when 100 identical FATAL events arrive simultaneously across milliseconds.
   */
  private async upsertIncidentAtomic(params: {
    incidentId: string;
    ruleId: string;
    serviceName: string;
    host: string;
    errorCode: string | null;
    traceId: string;
    message: string;
  }): Promise<number> {
    const rows = await this.prisma.$queryRaw<Array<{ incident_count: number }>>`
      INSERT INTO "incidents" (
        "id", "rule_id", "service_name", "host", "error_code",
        "incident_count", "status", "triggered_at", "trace_id", "message"
      )
      VALUES (
        ${params.incidentId}::uuid,
        ${params.ruleId}::uuid,
        ${params.serviceName},
        ${params.host},
        ${params.errorCode},
        1,
        'OPEN',
        NOW(),
        ${params.traceId},
        ${params.message}
      )
      ON CONFLICT ("id")
      DO UPDATE SET
        "incident_count" = "incidents"."incident_count" + 1
      RETURNING "incident_count"
    `;

    return rows[0]?.incident_count ?? 1;
  }
}
