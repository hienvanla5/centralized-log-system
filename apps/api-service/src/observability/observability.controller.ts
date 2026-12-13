import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { RBAC_ROLES } from '@csla/shared';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  ObservabilityService,
  type ObservabilityMetricsResponseDto,
} from './observability.service';

/**
 * Pipeline Self-Observability Controller (API-018 / Table PL.1 / TC-F08 / TC-NFR05).
 * Restricted strictly to ADMIN and SRE_DEV (MANAGER receives HTTP 403 Forbidden).
 */
@Controller('observability')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ObservabilityController {
  constructor(private readonly observabilityService: ObservabilityService) {}

  @Get('metrics')
  @Roles(RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV)
  async getMetrics(
    @Query('refresh') refresh?: string,
  ): Promise<ObservabilityMetricsResponseDto> {
    const forceRefresh = refresh === 'true' || refresh === '1';
    return this.observabilityService.getMetrics(forceRefresh);
  }
}
