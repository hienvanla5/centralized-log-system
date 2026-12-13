import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  LOG_SEVERITIES,
  type AlertChannelType,
  type LogSeverity,
} from '@csla/shared';

const ALERT_CHANNELS: readonly AlertChannelType[] = ['TELEGRAM', 'EMAIL', 'BOTH'] as const;

export class CreateAlertRuleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  ruleName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  conditionExpr!: string;

  @IsString()
  @IsIn(LOG_SEVERITIES)
  severity!: LogSeverity;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  threshold?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(86400)
  windowSeconds?: number = 60;

  @IsOptional()
  @IsString()
  @IsIn(ALERT_CHANNELS)
  notifyChannel?: AlertChannelType = 'TELEGRAM';

  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean = true;
}

export class UpdateAlertRuleDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  ruleName?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  conditionExpr?: string;

  @IsOptional()
  @IsString()
  @IsIn(LOG_SEVERITIES)
  severity?: LogSeverity;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  threshold?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(86400)
  windowSeconds?: number;

  @IsOptional()
  @IsString()
  @IsIn(ALERT_CHANNELS)
  notifyChannel?: AlertChannelType;

  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;
}
