import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { IncidentStatus, IncidentSummaryDto } from '@csla/shared';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { PrismaService } from '../infrastructure/clients/prisma.service';
import type { ListIncidentsQueryDto, UpdateIncidentStatusDto } from './dto/incidents.dto';

export interface IncidentDetailDto extends IncidentSummaryDto {
  severity: string;
  notifyChannel: string;
  traceId: string | null;
  message: string | null;
  resolvedAt: string | null;
}

export interface PaginatedIncidentsResponseDto {
  total: number;
  page: number;
  pageSize: number;
  summary: {
    open: number;
    investigating: number;
    resolved: number;
    totalGroupedEvents: number;
  };
  items: IncidentDetailDto[];
}

@Injectable()
export class IncidentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async list(query: ListIncidentsQueryDto): Promise<PaginatedIncidentsResponseDto> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const serviceFilter = (query.service_name ?? query.serviceName)?.trim();
    const hostFilter = query.host?.trim();
    const searchFilter = query.search?.trim();

    const where: Prisma.IncidentWhereInput = {};
    if (query.status) {
      where.status = query.status;
    }
    if (serviceFilter) {
      where.serviceName = serviceFilter;
    }
    if (hostFilter) {
      where.host = hostFilter;
    }
    if (query.severity) {
      where.rule = { severity: query.severity };
    }
    if (searchFilter) {
      where.OR = [
        { errorCode: { contains: searchFilter, mode: 'insensitive' } },
        { serviceName: { contains: searchFilter, mode: 'insensitive' } },
        { host: { contains: searchFilter, mode: 'insensitive' } },
        { message: { contains: searchFilter, mode: 'insensitive' } },
        { traceId: { contains: searchFilter, mode: 'insensitive' } },
        { rule: { ruleName: { contains: searchFilter, mode: 'insensitive' } } },
      ];
    }

    const [total, rows, statusGroups, groupedEventsAgg] = await Promise.all([
      this.prisma.incident.count({ where }),
      this.prisma.incident.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { triggeredAt: 'desc' },
        include: {
          rule: {
            select: {
              ruleName: true,
              severity: true,
              notifyChannel: true,
            },
          },
        },
      }),
      this.prisma.incident.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.incident.aggregate({
        _sum: { incidentCount: true },
      }),
    ]);

    const statusCounts: Record<string, number> = {
      OPEN: 0,
      INVESTIGATING: 0,
      RESOLVED: 0,
    };
    for (const grp of statusGroups) {
      statusCounts[grp.status] = grp._count._all;
    }

    const items: IncidentDetailDto[] = rows.map((row) => ({
      id: row.id,
      ruleId: row.ruleId,
      ruleName: row.rule?.ruleName ?? 'Unknown Rule',
      severity: row.rule?.severity ?? 'ERROR',
      notifyChannel: row.rule?.notifyChannel ?? 'TELEGRAM',
      serviceName: row.serviceName,
      host: row.host,
      errorCode: row.errorCode,
      incidentCount: row.incidentCount,
      status: row.status as IncidentStatus,
      triggeredAt: row.triggeredAt.toISOString(),
      resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
      traceId: row.traceId,
      message: row.message,
    }));

    return {
      total,
      page,
      pageSize,
      summary: {
        open: statusCounts.OPEN,
        investigating: statusCounts.INVESTIGATING,
        resolved: statusCounts.RESOLVED,
        totalGroupedEvents: groupedEventsAgg._sum.incidentCount ?? 0,
      },
      items,
    };
  }

  async updateStatus(
    id: string,
    dto: UpdateIncidentStatusDto,
    actor: AuthenticatedUser,
    ipAddress: string | null,
  ): Promise<IncidentDetailDto> {
    const existing = await this.prisma.incident.findUnique({
      where: { id },
      include: {
        rule: {
          select: {
            ruleName: true,
            severity: true,
            notifyChannel: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Incident "${id}" not found`);
    }

    const updated = await this.prisma.incident.update({
      where: { id },
      data: {
        status: dto.status,
        resolvedAt: dto.status === 'RESOLVED' ? new Date() : null,
      },
      include: {
        rule: {
          select: {
            ruleName: true,
            severity: true,
            notifyChannel: true,
          },
        },
      },
    });

    await this.auditService.record({
      userId: actor.id,
      action: 'INCIDENT_STATUS_UPDATED',
      targetResource: `incident:${id} (${existing.status}->${dto.status})`,
      ipAddress,
    });

    return {
      id: updated.id,
      ruleId: updated.ruleId,
      ruleName: updated.rule?.ruleName ?? 'Unknown Rule',
      severity: updated.rule?.severity ?? 'ERROR',
      notifyChannel: updated.rule?.notifyChannel ?? 'TELEGRAM',
      serviceName: updated.serviceName,
      host: updated.host,
      errorCode: updated.errorCode,
      incidentCount: updated.incidentCount,
      status: updated.status as IncidentStatus,
      triggeredAt: updated.triggeredAt.toISOString(),
      resolvedAt: updated.resolvedAt ? updated.resolvedAt.toISOString() : null,
      traceId: updated.traceId,
      message: updated.message,
    };
  }
}
