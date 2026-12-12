import { Injectable, Logger } from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../infrastructure/clients/prisma.service';

export interface RecordAuditParams {
  userId?: string | null;
  action: string;
  targetResource: string;
  ipAddress?: string | null;
}

export interface AuditLogItemDto {
  id: string;
  userId: string | null;
  username: string | null;
  role: string | null;
  action: string;
  targetResource: string;
  ipAddress: string | null;
  createdAt: string;
}

/**
 * Extracts normalized client IPv4/IPv6 address (Nginx X-Forwarded-For aware).
 */
export function extractClientIp(request?: Request): string | null {
  if (!request) return null;
  const forwarded = request.headers['x-forwarded-for'];
  let rawIp = '';
  if (typeof forwarded === 'string' && forwarded.trim()) {
    rawIp = forwarded.split(',')[0].trim();
  } else if (Array.isArray(forwarded) && forwarded.length > 0) {
    rawIp = forwarded[0].trim();
  } else {
    rawIp = request.ip || request.socket?.remoteAddress || '';
  }

  if (!rawIp) return null;
  const normalized = rawIp.startsWith('::ffff:') ? rawIp.slice(7) : rawIp;
  return normalized.slice(0, 64);
}

/**
 * Security & Configuration Audit Logging Service (BR-06 / Table 3.9 `audit_logs`).
 * Persists accountability trail strictly to PostgreSQL admin database.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(params: RecordAuditParams): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: params.userId ?? null,
          action: params.action.slice(0, 80),
          targetResource: params.targetResource.slice(0, 160),
          ipAddress: params.ipAddress ? params.ipAddress.slice(0, 64) : null,
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to write audit_logs entry (${params.action} -> ${params.targetResource}): ${(error as Error).message}`,
      );
    }
  }

  async listRecent(limit = 50): Promise<{ total: number; items: AuditLogItemDto[] }> {
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
    const [total, rows] = await Promise.all([
      this.prisma.auditLog.count(),
      this.prisma.auditLog.findMany({
        take: safeLimit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              username: true,
              role: { select: { roleName: true } },
            },
          },
        },
      }),
    ]);

    return {
      total,
      items: rows.map((row) => ({
        id: row.id.toString(),
        userId: row.userId,
        username: row.user?.username ?? null,
        role: row.user?.role?.roleName ?? null,
        action: row.action,
        targetResource: row.targetResource,
        ipAddress: row.ipAddress,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }
}
