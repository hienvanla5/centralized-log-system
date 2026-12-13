import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { RBAC_ROLES } from '@csla/shared';
import { extractClientIp } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CreateAlertRuleDto, UpdateAlertRuleDto } from './dto/alert-rule.dto';
import { RulesService, type AlertRuleResponseDto } from './rules.service';

/**
 * Dynamic Alert Rules Controller (API-011 / Table PL.1 / TC-F09).
 * Restricted to ADMIN and SRE_DEV; MANAGER receives HTTP 403 Forbidden.
 */
@Controller('alert-rules')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RulesController {
  constructor(private readonly rulesService: RulesService) {}

  @Get()
  @Roles(RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV)
  async list(): Promise<{ total: number; items: AlertRuleResponseDto[] }> {
    return this.rulesService.list();
  }

  @Get(':id')
  @Roles(RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV)
  async findOne(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<AlertRuleResponseDto> {
    return this.rulesService.findOne(id);
  }

  @Post()
  @Roles(RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV)
  async create(
    @Body() dto: CreateAlertRuleDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: Request,
  ): Promise<AlertRuleResponseDto> {
    return this.rulesService.create(dto, user, extractClientIp(request));
  }

  @Put(':id')
  @Roles(RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV)
  async update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAlertRuleDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: Request,
  ): Promise<AlertRuleResponseDto> {
    return this.rulesService.update(id, dto, user, extractClientIp(request));
  }

  @Delete(':id')
  @Roles(RBAC_ROLES.ADMIN)
  async remove(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: Request,
  ): Promise<{ deleted: true; id: string; hotReloadSubscribers: number }> {
    return this.rulesService.remove(id, user, extractClientIp(request));
  }
}
