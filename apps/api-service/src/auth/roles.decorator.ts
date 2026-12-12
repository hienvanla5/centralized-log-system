import { SetMetadata } from '@nestjs/common';
import type { RbacRoleName } from '@csla/shared';

export const ROLES_KEY = 'csla_rbac_roles';

/**
 * Declares allowed RBAC roles on a controller or route handler (Table PL.1 & BR-06).
 */
export const Roles = (...roles: RbacRoleName[]) => SetMetadata(ROLES_KEY, roles);
