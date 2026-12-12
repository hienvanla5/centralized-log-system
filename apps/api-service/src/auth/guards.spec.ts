import assert from 'node:assert/strict';
import test from 'node:test';
import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { RBAC_ROLES, type RbacRoleName } from '@csla/shared';
import type { AuthenticatedRequest } from './current-user.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';
import { ROLES_KEY } from './roles.decorator';

function createHttpContext(request: Partial<AuthenticatedRequest>, handlerRoles?: RbacRoleName[]): ExecutionContext {
  const handler = () => undefined;
  if (handlerRoles) {
    Reflect.defineMetadata(ROLES_KEY, handlerRoles, handler);
  }
  const controllerClass = class DummyController {};
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
    getHandler: () => handler,
    getClass: () => controllerClass,
  } as unknown as ExecutionContext;
}

test('JwtAuthGuard rejects requests without Authorization header with 401', async () => {
  const jwtService = new JwtService({ secret: 'unit-test-secret' });
  const guard = new JwtAuthGuard(jwtService);
  const ctx = createHttpContext({ headers: {} });

  await assert.rejects(() => guard.canActivate(ctx), UnauthorizedException);
});

test('JwtAuthGuard rejects requests with tampered JWT with 401', async () => {
  const jwtService = new JwtService({ secret: 'unit-test-secret' });
  const guard = new JwtAuthGuard(jwtService);
  const ctx = createHttpContext({
    headers: { authorization: 'Bearer invalid.jwt.token' },
  });

  await assert.rejects(() => guard.canActivate(ctx), UnauthorizedException);
});

test('JwtAuthGuard accepts valid Bearer JWT and populates request.user', async () => {
  const jwtService = new JwtService({ secret: 'unit-test-secret' });
  const guard = new JwtAuthGuard(jwtService);
  const token = await jwtService.signAsync({
    sub: 'user-uuid-1',
    username: 'engineer',
    email: 'engineer@csla.local',
    role: RBAC_ROLES.SRE_DEV,
    permissions: { logs: ['search'] },
  });
  const req: Partial<AuthenticatedRequest> = {
    headers: { authorization: `Bearer ${token}` },
  };
  const ctx = createHttpContext(req);

  const allowed = await guard.canActivate(ctx);
  assert.equal(allowed, true);
  assert.equal(req.user?.username, 'engineer');
  assert.equal(req.user?.role, RBAC_ROLES.SRE_DEV);
});

test('RolesGuard blocks MANAGER from ADMIN/SRE_DEV endpoints with 403 Forbidden (BR-06 / TC-F09)', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);
  const ctx = createHttpContext(
    {
      user: {
        id: 'mgr-1',
        username: 'manager',
        email: 'manager@csla.local',
        role: RBAC_ROLES.MANAGER,
        permissions: { reports: ['read', 'export'] },
      },
    },
    [RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV],
  );

  assert.throws(() => guard.canActivate(ctx), ForbiddenException);
});

test('RolesGuard allows SRE_DEV and ADMIN on authorized routes', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);
  const ctx = createHttpContext(
    {
      user: {
        id: 'eng-1',
        username: 'engineer',
        email: 'engineer@csla.local',
        role: RBAC_ROLES.SRE_DEV,
        permissions: { logs: ['search'] },
      },
    },
    [RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV],
  );

  assert.equal(guard.canActivate(ctx), true);
});
