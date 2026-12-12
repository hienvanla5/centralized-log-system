import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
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
import { ListIncidentsQueryDto, UpdateIncidentStatusDto } from './dto/incidents.dto';
import {
  IncidentsService,
  type IncidentDetailDto,
  type PaginatedIncidentsResponseDto,
} from './incidents.service';

@Controller('incidents')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IncidentsController {
  constructor(private readonly incidentsService: IncidentsService) {}

  /**
   * Lists deduplicated incidents with grouped `incidentCount` & rule metadata.
   * Accessible by all 3 RBAC roles (ADMIN, SRE_DEV, MANAGER) per Table PL.1.
   */
  @Get()
  @Roles(RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV, RBAC_ROLES.MANAGER)
  async list(@Query() query: ListIncidentsQueryDto): Promise<PaginatedIncidentsResponseDto> {
    return this.incidentsService.list(query);
  }

  /**
   * Updates incident triage status (OPEN / INVESTIGATING / RESOLVED) and records `audit_logs`.
   * Restricted to ADMIN and SRE_DEV (MANAGER receives HTTP 403 per Table PL.1).
   */
  @Patch(':id/status')
  @Roles(RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV)
  async updateStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateIncidentStatusDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: Request,
  ): Promise<IncidentDetailDto> {
    return this.incidentsService.updateStatus(id, dto, user, extractClientIp(request));
  }
}
