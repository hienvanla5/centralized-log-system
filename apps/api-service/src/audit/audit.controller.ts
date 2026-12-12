import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { RBAC_ROLES } from '@csla/shared';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AuditService } from './audit.service';

@Controller('audit-logs')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @Roles(RBAC_ROLES.ADMIN)
  async list(@Query('limit') limit?: string) {
    return this.auditService.listRecent(limit ? Number(limit) : 50);
  }
}
