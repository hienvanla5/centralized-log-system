import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { RBAC_ROLES } from '@csla/shared';

/**
 * Load root .env if needed and automatically prefer HOST_DATABASE_URL
 * when executing CLI seed from the Windows/macOS host outside Docker.
 */
function resolveSeedDatabaseUrl(): string | undefined {
  const rootEnvPath = path.resolve(__dirname, '../../../.env');
  const envMap: Record<string, string> = {};

  if (fs.existsSync(rootEnvPath)) {
    const raw = fs.readFileSync(rootEnvPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      envMap[key] = val;
    }
  }

  const runningInDocker = fs.existsSync('/.dockerenv');
  const currentUrl = process.env.DATABASE_URL || envMap.DATABASE_URL;
  const hostUrl = process.env.HOST_DATABASE_URL || envMap.HOST_DATABASE_URL;

  if (!runningInDocker && currentUrl?.includes('@postgres:') && hostUrl) {
    return hostUrl;
  }
  return currentUrl;
}

const resolvedDbUrl = resolveSeedDatabaseUrl();
const prisma = new PrismaClient(
  resolvedDbUrl ? { datasources: { db: { url: resolvedDbUrl } } } : undefined,
);

const BCRYPT_SALT_ROUNDS = 10;

async function main(): Promise<void> {
  console.log('[CSLA Seed] Starting idempotent PostgreSQL 16 seed...');

  // 1. Seed 3 RBAC roles (Table 3.9 & Table PL.1)
  const rolesData = [
    {
      roleName: RBAC_ROLES.ADMIN,
      description: 'Quản trị viên hệ thống — Toàn quyền cấu hình, tra cứu, quy tắc cảnh báo & báo cáo',
      permissions: {
        logs: ['search'],
        incidents: ['read', 'update'],
        alert_rules: ['read', 'create', 'update', 'delete'],
        reports: ['read', 'generate', 'export'],
        observability: ['read'],
        ilm: ['read', 'manage'],
        audit_logs: ['read'],
      },
    },
    {
      roleName: RBAC_ROLES.SRE_DEV,
      description: 'Kỹ sư SRE / Developer — Tra cứu log, điều tra sự cố, cấu hình quy tắc & giám sát Pipeline',
      permissions: {
        logs: ['search'],
        incidents: ['read', 'update'],
        alert_rules: ['read', 'create', 'update'],
        reports: ['read', 'generate', 'export'],
        observability: ['read'],
        ilm: ['read'],
      },
    },
    {
      roleName: RBAC_ROLES.MANAGER,
      description: 'Quản lý vận hành — Chỉ xem tổng hợp sự cố và tải báo cáo ngày (bị chặn tạo/sửa rule & tra cứu log thô)',
      permissions: {
        incidents: ['read'],
        reports: ['read', 'export'],
      },
    },
  ];

  const roleMap = new Map<string, number>();
  for (const r of rolesData) {
    const upserted = await prisma.role.upsert({
      where: { roleName: r.roleName },
      update: {
        description: r.description,
        permissions: r.permissions,
      },
      create: r,
    });
    roleMap.set(upserted.roleName, upserted.id);
  }
  console.log(`[CSLA Seed] Upserted ${roleMap.size} RBAC roles: ${[...roleMap.keys()].join(', ')}`);

  // 2. Seed exact 3 demo accounts from Report Section 5.1.2
  const usersData = [
    {
      username: 'admin',
      plainPassword: 'Admin@2026!',
      email: 'admin@csla.local',
      roleName: RBAC_ROLES.ADMIN,
    },
    {
      username: 'engineer',
      plainPassword: 'Eng@2026!',
      email: 'engineer@csla.local',
      roleName: RBAC_ROLES.SRE_DEV,
    },
    {
      username: 'manager',
      plainPassword: 'Mgr@2026!',
      email: 'manager@csla.local',
      roleName: RBAC_ROLES.MANAGER,
    },
  ];

  for (const u of usersData) {
    const roleId = roleMap.get(u.roleName);
    if (!roleId) {
      throw new Error(`Role not found for ${u.roleName}`);
    }
    const passwordHash = await bcrypt.hash(u.plainPassword, BCRYPT_SALT_ROUNDS);
    await prisma.user.upsert({
      where: { username: u.username },
      update: {
        email: u.email,
        passwordHash,
        roleId,
        isActive: true,
      },
      create: {
        username: u.username,
        email: u.email,
        passwordHash,
        roleId,
        isActive: true,
      },
    });
  }
  console.log('[CSLA Seed] Upserted 3 demo RBAC users: admin, engineer, manager');

  // 3. Seed 3 default Alert Rules (Hot Path FATAL / CRITICAL / HTTP 5xx)
  const alertRulesData = [
    {
      ruleName: 'FATAL Payment Timeout',
      conditionExpr: "severity == 'FATAL' OR error_code == 'ERR_PAYMENT_TIMEOUT'",
      severity: 'FATAL',
      threshold: 1,
      windowSeconds: 60,
      notifyChannel: 'TELEGRAM',
      isEnabled: true,
    },
    {
      ruleName: 'CRITICAL DB Deadlock',
      conditionExpr: "severity == 'CRITICAL' OR error_code == 'ERR_DB_DEADLOCK'",
      severity: 'CRITICAL',
      threshold: 1,
      windowSeconds: 60,
      notifyChannel: 'BOTH',
      isEnabled: true,
    },
    {
      ruleName: 'HTTP 5xx Error',
      conditionExpr: "severity == 'ERROR' AND error_code LIKE 'HTTP_5%'",
      severity: 'ERROR',
      threshold: 5,
      windowSeconds: 60,
      notifyChannel: 'TELEGRAM',
      isEnabled: true,
    },
  ];

  for (const rule of alertRulesData) {
    await prisma.alertRule.upsert({
      where: { ruleName: rule.ruleName },
      update: {
        conditionExpr: rule.conditionExpr,
        severity: rule.severity,
        threshold: rule.threshold,
        windowSeconds: rule.windowSeconds,
        notifyChannel: rule.notifyChannel,
        isEnabled: rule.isEnabled,
      },
      create: rule,
    });
  }
  console.log(`[CSLA Seed] Upserted ${alertRulesData.length} default alert_rules.`);
  console.log('[CSLA Seed] Completed successfully!');
}

main()
  .catch((err) => {
    console.error('[CSLA Seed] Failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
