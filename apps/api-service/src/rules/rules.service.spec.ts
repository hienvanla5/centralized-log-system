import assert from 'node:assert/strict';
import test from 'node:test';
import { REDIS_KEYS } from '@csla/shared';
import { RulesService } from './rules.service';

test('RulesService.create persists rule, writes audit_logs, and publishes Redis rules:updated', async () => {
  const auditCalls: Array<{ action: string; targetResource: string }> = [];
  const published: Array<{ channel: string; payload: string }> = [];

  const now = new Date();
  const mockPrisma = {
    alertRule: {
      create: async ({ data }: { data: Record<string, unknown> }) => ({
        id: '11111111-1111-4111-8111-111111111111',
        ...data,
        createdAt: now,
        updatedAt: now,
      }),
    },
  };
  const mockRedis = {
    client: {
      publish: async (channel: string, payload: string) => {
        published.push({ channel, payload });
        return 1;
      },
    },
  };
  const mockAudit = {
    record: async (entry: { action: string; targetResource: string }) => {
      auditCalls.push(entry);
    },
  };

  const service = new RulesService(
    mockPrisma as never,
    mockRedis as never,
    mockAudit as never,
  );

  const created = await service.create(
    {
      ruleName: 'Test Hot Reload Rule',
      conditionExpr: "severity == 'CRITICAL'",
      severity: 'CRITICAL',
      threshold: 2,
      windowSeconds: 60,
      notifyChannel: 'TELEGRAM',
      isEnabled: true,
    },
    {
      id: '22222222-2222-4222-8222-222222222222',
      username: 'admin',
      email: 'admin@csla.local',
      role: 'ADMIN',
      permissions: {},
    },
    '127.0.0.1',
  );

  assert.equal(created.ruleName, 'Test Hot Reload Rule');
  assert.equal(created.hotReloadSubscribers, 1);
  assert.equal(auditCalls.length, 1);
  assert.equal(auditCalls[0].action, 'ALERT_RULE_CREATED');
  assert.equal(published.length, 1);
  assert.equal(published[0].channel, REDIS_KEYS.RULES_UPDATED_CHANNEL);
  const parsedPayload = JSON.parse(published[0].payload) as {
    action: string;
    ruleName: string;
  };
  assert.equal(parsedPayload.action, 'CREATED');
  assert.equal(parsedPayload.ruleName, 'Test Hot Reload Rule');
});
