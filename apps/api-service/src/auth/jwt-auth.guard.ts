import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AuthenticatedUser, JwtPayload } from './auth.types';
import type { AuthenticatedRequest } from './current-user.decorator';

/**
 * Stateless Bearer JWT Authentication Guard (BR-06 / Authentication Actor).
 * Rejects missing, malformed, invalid, or expired tokens with HTTP 401 Unauthorized.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers.authorization;

    if (!authHeader || typeof authHeader !== 'string') {
      throw new UnauthorizedException('Missing Authorization Bearer token');
    }

    const [scheme, token] = authHeader.trim().split(/\s+/);
    if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
      throw new UnauthorizedException('Malformed Authorization header; expected Bearer <token>');
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      if (!payload?.sub || !payload?.username || !payload?.role) {
        throw new UnauthorizedException('Malformed JWT payload');
      }

      const authenticatedUser: AuthenticatedUser = {
        id: payload.sub,
        username: payload.username,
        email: payload.email,
        role: payload.role,
        permissions: payload.permissions ?? {},
      };
      request.user = authenticatedUser;
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Invalid or expired JWT token');
    }
  }
}
