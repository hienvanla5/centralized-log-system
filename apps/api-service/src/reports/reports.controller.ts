import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { RBAC_ROLES } from '@csla/shared';
import { extractClientIp } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { BatchReportCronService } from './batch-report.service';
import { ReportExporterService } from './report-exporter.service';
import { GenerateDailyReportDto, type DailyReportDto } from './report.types';

/**
 * Daily Operational Reports Controller (API-014 / Table PL.1 / TC-F07).
 * Accessible by all 3 RBAC roles (ADMIN, SRE_DEV, MANAGER) for listing and PDF/Excel export.
 */
@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportsController {
  constructor(
    private readonly batchReportService: BatchReportCronService,
    private readonly exporterService: ReportExporterService,
  ) {}

  @Get('daily')
  @Roles(RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV, RBAC_ROLES.MANAGER)
  async listDaily(
    @Query('limit') limit?: string,
  ): Promise<{ total: number; items: DailyReportDto[] }> {
    return this.batchReportService.listDailyReports(limit ? Number(limit) : 30);
  }

  @Post('generate')
  @HttpCode(HttpStatus.OK)
  @Roles(RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV, RBAC_ROLES.MANAGER)
  async generateNow(
    @Body() dto: GenerateDailyReportDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: Request,
  ): Promise<DailyReportDto> {
    return this.batchReportService.generateDailyReport({
      date: dto?.date,
      notifyEmail: dto?.notifyEmail ?? false,
      actor: user,
      ipAddress: extractClientIp(request),
    });
  }

  @Get(':id')
  @Roles(RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV, RBAC_ROLES.MANAGER)
  async findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<DailyReportDto> {
    return this.batchReportService.getDailyReportById(id);
  }

  @Get(':id/export')
  @Roles(RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV, RBAC_ROLES.MANAGER)
  async exportReport(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query('format') format: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const normalizedFormat = (format || 'pdf').toLowerCase().trim();
    if (normalizedFormat !== 'pdf' && normalizedFormat !== 'xlsx') {
      throw new BadRequestException(
        `Unsupported export format '${format}'. Allowed values: pdf, xlsx`,
      );
    }

    const report = await this.batchReportService.getDailyReportById(id);
    const safeDate = report.reportDate.replace(/[^0-9-]/g, '');

    if (normalizedFormat === 'pdf') {
      const pdfBuffer = await this.exporterService.generatePdfBuffer(report);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="csla-daily-report-${safeDate}.pdf"`,
      );
      res.setHeader('Content-Length', String(pdfBuffer.length));
      res.status(HttpStatus.OK).send(pdfBuffer);
      return;
    }

    const xlsxBuffer = await this.exporterService.generateExcelBuffer(report);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="csla-daily-report-${safeDate}.xlsx"`,
    );
    res.setHeader('Content-Length', String(xlsxBuffer.length));
    res.status(HttpStatus.OK).send(xlsxBuffer);
  }
}
