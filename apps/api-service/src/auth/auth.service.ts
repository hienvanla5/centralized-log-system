import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import type { RbacRoleName } from '@csla/shared';
import { PrismaService } from '../infrastructure/clients/prisma.service';
import type { AuthenticatedUser, JwtPayload, LoginResponseDto } from './auth.types';
import type { LoginDto } from './dto/login.dto';

export interface LoginAttemptContext {
  ipAddress?: string;
}

export interface AuthLoginOutcome {
  response: LoginResponseDto;
  userId: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly expiresIn: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    this.expiresIn = this.configService.get<string>('JWT_EXPIRES_IN', '24h');
  }

  /**
   * Validate username/password against PostgreSQL `users` & `roles` via bcrypt
   * and issue a stateless Bearer JWT containing role & JSONB permissions.
   */
  async login(dto: LoginDto): Promise<LoginResponseDto> {
    const username = dto.username.trim();
    const userRecord = await this.prisma.user.findUnique({
      where: { username },
      include: { role: true },
    });

    if (!userRecord || !userRecord.isActive) {
      this.logger.warn(`Failed login attempt for username="${username}" (user missing or inactive)`);
      throw new UnauthorizedException('Invalid username or password');
    }

    const passwordValid = await bcrypt.compare(dto.password, userRecord.passwordHash);
    if (!passwordValid) {
      this.logger.warn(`Failed login attempt for username="${username}" (invalid password)`);
      throw new UnauthorizedException('Invalid username or password');
    }

    const roleName = userRecord.role.roleName as RbacRoleName;
    const permissions =
      userRecord.role.permissions && typeof userRecord.role.permissions === 'object'
        ? (userRecord.role.permissions as Record<string, unknown>)
        : {};

    const payload: JwtPayload = {
      sub: userRecord.id,
      username: userRecord.username,
      email: userRecord.email,
      role: roleName,
      permissions,
    };

    const accessToken = await this.jwtService.signAsync(payload);
    const user: AuthenticatedUser = {
      id: userRecord.id,
      username: userRecord.username,
      email: userRecord.email,
      role: roleName,
      permissions,
    };

    this.logger.log(`Issued Bearer JWT for user="${user.username}" role="${user.role}"`);
    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.expiresIn,
      user,
    };
  }

  async findUserIdByUsername(username: string): Promise<string | null> {
    const found = await this.prisma.user.findUnique({
      where: { username: username.trim() },
      select: { id: true },
    });
    return found?.id ?? null;
  }
}
