import type { RbacRoleName } from '@csla/shared';

export interface JwtPayload {
  sub: string;
  username: string;
  email: string;
  role: RbacRoleName;
  permissions: Record<string, unknown>;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedUser {
  id: string;
  username: string;
  email: string;
  role: RbacRoleName;
  permissions: Record<string, unknown>;
}

export interface LoginResponseDto {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: AuthenticatedUser;
}
