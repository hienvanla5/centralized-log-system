import { IsBoolean, IsOptional, Matches } from 'class-validator';

export interface SeverityCountMap {
  INFO: number;
  WARN: number;
  ERROR: number;
  CRITICAL: number;
  FATAL: number;
}

export interface TopErrorItemDto {
  errorCode: string;
  count: number;
  percentage: number;
  primaryService: string;
}

export interface ServiceHealthItemDto {
  serviceName: string;
  totalLogs: number;
  errorCount: number;
  errorRate: number;
  slaPercentage: number;
}

export interface HourlyTrendBucketDto {
  timestamp: string;
  totalLogs: number;
  errorCount: number;
  errorRate: number;
}

export interface DailyReportSummaryDto {
  generatedAt: string;
  dataSource: 'elasticsearch';
  operationalDbQueries: 0;
  targetIndexPattern: string;
  windowStart: string;
  windowEnd: string;
  durationMs: number;
  totalLogs: number;
  errorCount: number;
  errorRate: number;
  slaPercentage: number;
  severityBreakdown: SeverityCountMap;
  topErrorCodes: TopErrorItemDto[];
  serviceBreakdown: ServiceHealthItemDto[];
  hourlyTrend: HourlyTrendBucketDto[];
  emailNotificationSent: boolean;
}

export interface DailyReportDto {
  id: string;
  reportDate: string;
  totalLogs: number;
  errorRate: number;
  slaPercentage: number;
  reportFileUrl: string | null;
  summary: DailyReportSummaryDto;
  createdAt: string;
}

export class GenerateDailyReportDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must be formatted as YYYY-MM-DD',
  })
  date?: string;

  @IsOptional()
  @IsBoolean()
  notifyEmail?: boolean = false;
}
