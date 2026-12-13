import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BatchReportCronService } from './batch-report.service';
import { ReportExporterService } from './report-exporter.service';
import { ReportsController } from './reports.controller';

@Module({
  imports: [AuthModule],
  controllers: [ReportsController],
  providers: [BatchReportCronService, ReportExporterService],
  exports: [BatchReportCronService, ReportExporterService],
})
export class ReportsModule {}
