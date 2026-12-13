import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  REDIS_KEYS,
  type AlertChannelType,
  type AlertRuleContract,
  type LogSeverity,
} from '@csla/shared';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { PrismaService } from '../infrastructure/clients/prisma.service';
import { RedisService } from '../infrastructure/clients/redis.service';
import type { CreateAlertRuleDto, UpdateAlertRuleDto } from './dto/alert-rule.dto';

export interface AlertRuleResponseDto extends AlertRuleContract {
  createdAt: string;
  updatedAt: string;
  incidentCount?: number;
  hotReloadSubscribers?: number;
}

export interface RulesUpdatedEventPayload {
  action: 'CREATED' | 'UPDATED' | 'DELETED';
  ruleId: string;
  ruleName: string;
  actor: string;
  timestamp: string;
}

/**
 * Dynamic Alert Rules Management Service (API-011 / BR-11 / TC-F09).
 * Persists rule configurations in PostgreSQL `alert_rules`, writes `audit_logs`,
 * and publishes a GoF Observer signal to Redis Pub/Sub `rules:updated` so
 * `alert-service` hot-reloads rules in RAM with 0s downtime.
 */
@Injectable()
export class RulesService {
  private readonly logger = new Logger(RulesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly auditService: AuditService,
  ) {}

  async list(): Promise<{ total: number; items: AlertRuleResponseDto[] }> {
    const rows = await this.prisma.alertRule.findMany({
      orderBy: [{ createdAt: 'asc' }],
      include: {
        _count: {
          select: { incidents: true },
        },
      },
    });

    return {
      total: rows.length,
      items: rows.map((row) => this.toResponseDto(row, row._count.incidents)),
    };
  }

  async findOne(id: string): Promise<AlertRuleResponseDto> {
    const row = await this.prisma.alertRule.findUnique({
      where: { id },
      include: {
        _count: {
          select: { incidents: true },
        },
      },
    });
    if (!row) {
      throw new NotFoundException(`AlertRule with id '${id}' not found`);
    }
    return this.toResponseDto(row, row._count.incidents);
  }

  async create(
    dto: CreateAlertRuleDto,
    actor: AuthenticatedUser,
    ipAddress: string | null,
  ): Promise<AlertRuleResponseDto> {
    try {
      const created = await this.prisma.alertRule.create({
        data: {
          ruleName: dto.ruleName.trim(),
          conditionExpr: dto.conditionExpr.trim(),
          severity: dto.severity,
          threshold: dto.threshold ?? 1,
          windowSeconds: dto.windowSeconds ?? 60,
          notifyChannel: dto.notifyChannel ?? 'TELEGRAM',
          isEnabled: dto.isEnabled ?? true,
        },
      });

      await this.auditService.record({
        userId: actor.id,
        action: 'ALERT_RULE_CREATED',
        targetResource: `alert_rule:${created.id}:${created.ruleName}`,
        ipAddress,
      });

      const subscribers = await this.publishRulesUpdated({
        action: 'CREATED',
        ruleId: created.id,
        ruleName: created.ruleName,
        actor: actor.username,
        timestamp: new Date().toISOString(),
      });

      return this.toResponseDto(created, 0, subscribers);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `Alert rule with name '${dto.ruleName.trim()}' already exists`,
        );
      }
      throw error;
    }
  }

  async update(
    id: string,
    dto: UpdateAlertRuleDto,
    actor: AuthenticatedUser,
    ipAddress: string | null,
  ): Promise<AlertRuleResponseDto> {
    const existing = await this.prisma.alertRule.findUnique({
      where: { id },
      include: { _count: { select: { incidents: true } } },
    });
    if (!existing) {
      throw new NotFoundException(`AlertRule with id '${id}' not found`);
    }

    try {
      const updated = await this.prisma.alertRule.update({
        where: { id },
        data: {
          ...(dto.ruleName !== undefined ? { ruleName: dto.ruleName.trim() } : {}),
          ...(dto.conditionExpr !== undefined
            ? { conditionExpr: dto.conditionExpr.trim() }
            : {}),
          ...(dto.severity !== undefined ? { severity: dto.severity } : {}),
          ...(dto.threshold !== undefined ? { threshold: dto.threshold } : {}),
          ...(dto.windowSeconds !== undefined
            ? { windowSeconds: dto.windowSeconds }
            : {}),
          ...(dto.notifyChannel !== undefined
            ? { notifyChannel: dto.notifyChannel }
            : {}),
          ...(dto.isEnabled !== undefined ? { isEnabled: dto.isEnabled } : {}),
        },
        include: { _count: { select: { incidents: true } } },
      });

      await this.auditService.record({
        userId: actor.id,
        action: 'ALERT_RULE_UPDATED',
        targetResource: `alert_rule:${updated.id}:${updated.ruleName}`,
        ipAddress,
      });

      const subscribers = await this.publishRulesUpdated({
        action: 'UPDATED',
        ruleId: updated.id,
        ruleName: updated.ruleName,
        actor: actor.username,
        timestamp: new Date().toISOString(),
      });

      return this.toResponseDto(updated, updated._count.incidents, subscribers);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `Alert rule with name '${dto.ruleName?.trim()}' already exists`,
        );
      }
      throw error;
    }
  }

  async remove(
    id: string,
    actor: AuthenticatedUser,
    ipAddress: string | null,
  ): Promise<{ deleted: true; id: string; hotReloadSubscribers: number }> {
    const existing = await this.prisma.alertRule.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`AlertRule with id '${id}' not found`);
    }

    await this.prisma.alertRule.delete({ where: { id } });

    await this.auditService.record({
      userId: actor.id,
      action: 'ALERT_RULE_DELETED',
      targetResource: `alert_rule:${existing.id}:${existing.ruleName}`,
      ipAddress,
    });

    const subscribers = await this.publishRulesUpdated({
      action: 'DELETED',
      ruleId: existing.id,
      ruleName: existing.ruleName,
      actor: actor.username,
      timestamp: new Date().toISOString(),
    });

    return {
      deleted: true,
      id: existing.id,
      hotReloadSubscribers: subscribers,
    };
  }

  private async publishRulesUpdated(payload: RulesUpdatedEventPayload): Promise<number> {
    try {
      const serialized = JSON.stringify(payload);
      const subscribers = await this.redis.client.publish(
        REDIS_KEYS.RULES_UPDATED_CHANNEL,
        serialized,
      );
      this.logger.log(
        `Published '${REDIS_KEYS.RULES_UPDATED_CHANNEL}' (${payload.action} ${payload.ruleName}) -> ${subscribers} active subscriber(s)`,
      );
      return subscribers;
    } catch (error) {
      this.logger.error(
        `Failed to publish Redis '${REDIS_KEYS.RULES_UPDATED_CHANNEL}': ${(error as Error).message}`,
      );
      return 0;
    }
  }

  private toResponseDto(
    row: {
      id: string;
      ruleName: string;
      conditionExpr: string;
      severity: string;
      threshold: number;
      windowSeconds: number;
      notifyChannel: string;
      isEnabled: boolean;
      createdAt: Date;
      updatedAt: Date;
    },
    incidentCount?: number,
    hotReloadSubscribers?: number,
  ): AlertRuleResponseDto {
    return {
      id: row.id,
      ruleName: row.ruleName,
      conditionExpr: row.conditionExpr,
      severity: row.severity as LogSeverity,
      threshold: row.threshold,
      windowSeconds: row.windowSeconds,
      notifyChannel: row.notifyChannel as AlertChannelType,
      isEnabled: row.isEnabled,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      ...(incidentCount !== undefined ? { incidentCount } : {}),
      ...(hotReloadSubscribers !== undefined ? { hotReloadSubscribers } : {}),
    };
  }
}
