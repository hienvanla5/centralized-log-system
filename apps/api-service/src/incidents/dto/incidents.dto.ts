import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { LOG_SEVERITIES, type IncidentStatus, type LogSeverity } from '@csla/shared';

export const INCIDENT_STATUSES: readonly IncidentStatus[] = [
  'OPEN',
  'INVESTIGATING',
  'RESOLVED',
] as const;

export class ListIncidentsQueryDto {
  @IsOptional()
  @IsIn(INCIDENT_STATUSES)
  status?: IncidentStatus;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  service_name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  serviceName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  host?: string;

  @IsOptional()
  @IsIn(LOG_SEVERITIES)
  severity?: LogSeverity;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  search?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}

export class UpdateIncidentStatusDto {
  @IsIn(INCIDENT_STATUSES, {
    message: `status must be one of: ${INCIDENT_STATUSES.join(', ')}`,
  })
  status!: IncidentStatus;
}
