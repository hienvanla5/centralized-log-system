import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { LOG_SEVERITIES, type LogSearchRequestDto, type LogSeverity } from '@csla/shared';

export class SearchLogsDto implements LogSearchRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  query?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  host?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  service_name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  serviceName?: string;

  @IsOptional()
  @IsIn(LOG_SEVERITIES)
  severity?: LogSeverity;

  @IsOptional()
  @IsArray()
  @IsIn(LOG_SEVERITIES, { each: true })
  severities?: LogSeverity[];

  @IsOptional()
  @IsString()
  @MaxLength(128)
  trace_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  traceId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  error_code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  errorCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  from?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  to?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize?: number;
}
