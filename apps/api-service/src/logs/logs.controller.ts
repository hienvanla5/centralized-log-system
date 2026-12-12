import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { RBAC_ROLES } from '@csla/shared';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SearchLogsDto } from './dto/search-logs.dto';
import type { LogFacetsDto } from './elasticsearch-search.adapter';
import { LogsService, type PaginatedLogSearchResponseDto } from './logs.service';

@Controller('logs')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LogsController {
  constructor(private readonly logsService: LogsService) {}

  /**
   * Multi-dimensional full-text log search + timeline histogram (Table PL.1 & Figure 3.7).
   * Strictly restricted to ADMIN and SRE_DEV (MANAGER receives HTTP 403 per BR-06).
   */
  @Post('search')
  @HttpCode(HttpStatus.OK)
  @Roles(RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV)
  async search(@Body() dto: SearchLogsDto): Promise<PaginatedLogSearchResponseDto> {
    return this.logsService.search(dto);
  }

  /**
   * Returns distinct host / service / severity / error_code facets from Elasticsearch
   * to populate Log Explorer filter controls.
   */
  @Get('facets')
  @Roles(RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV)
  async facets(): Promise<LogFacetsDto> {
    return this.logsService.getFacets();
  }
}
