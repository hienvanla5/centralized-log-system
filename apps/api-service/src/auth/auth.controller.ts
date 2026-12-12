import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuditService, extractClientIp } from '../audit/audit.service';
import { AuthService } from './auth.service';
import type { AuthenticatedUser, LoginResponseDto } from './auth.types';
import { CurrentUser } from './current-user.decorator';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Public authentication endpoint (Table PL.1).
   * Validates bcrypt credentials, issues stateless Bearer JWT with RBAC role & permissions,
   * and writes accountability record to `audit_logs` (BR-06).
   */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Req() request: Request): Promise<LoginResponseDto> {
    const ipAddress = extractClientIp(request);
    try {
      const result = await this.authService.login(dto);
      await this.auditService.record({
        userId: result.user.id,
        action: 'AUTH_LOGIN_SUCCESS',
        targetResource: 'POST /api/v1/auth/login',
        ipAddress,
      });
      return result;
    } catch (error) {
      const existingUserId = await this.authService.findUserIdByUsername(dto.username);
      await this.auditService.record({
        userId: existingUserId,
        action: 'AUTH_LOGIN_FAILED',
        targetResource: `POST /api/v1/auth/login (username=${dto.username.trim().slice(0, 40)})`,
        ipAddress,
      });
      throw error;
    }
  }

  /**
   * Returns current authenticated user profile from verified JWT payload.
   */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}
