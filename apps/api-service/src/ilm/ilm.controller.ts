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
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import type { Request } from 'express';
import { RBAC_ROLES } from '@csla/shared';
import { extractClientIp } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  IlmService,
  type ColdCompressionResultDto,
  type IlmStatusResponseDto,
} from './ilm.service';

export class SimulateColdDto {
  @IsOptional()
  @IsString()
  sourceIndex?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(100)
  @Max(50000)
  maxDocs?: number;
}

/**
 * Elasticsearch 4-Tier ILM Status & Cold Compression Demo Controller (API-015 / FR-05 / TC-F05).
 */
@Controller('ilm')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IlmController {
  constructor(private readonly ilmService: IlmService) {}

  @Get('status')
  @Roles(RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV, RBAC_ROLES.MANAGER)
  async getStatus(): Promise<IlmStatusResponseDto> {
    return this.ilmService.getStatus();
  }

  @Post('simulate-cold')
  @HttpCode(HttpStatus.OK)
  @Roles(RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV)
  async simulateCold(
    @Body() dto: SimulateColdDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: Request,
  ): Promise<ColdCompressionResultDto> {
    return this.ilmService.simulateColdCompression({
      sourceIndex: dto?.sourceIndex,
      maxDocs: dto?.maxDocs,
      actor: user,
      ipAddress: extractClientIp(request),
    });
  }
}
