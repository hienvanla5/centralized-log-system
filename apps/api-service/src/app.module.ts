import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { IlmModule } from './ilm/ilm.module';
import { IncidentsModule } from './incidents/incidents.module';
import { InfrastructureModule } from './infrastructure/clients/infrastructure.module';
import { LogsModule } from './logs/logs.module';
import { ObservabilityModule } from './observability/observability.module';
import { HealthController } from './presentation/health/health.controller';
import { ReportsModule } from './reports/reports.module';
import { RulesModule } from './rules/rules.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
    }),
    ScheduleModule.forRoot(),
    InfrastructureModule,
    AuditModule,
    AuthModule,
    LogsModule,
    IncidentsModule,
    RulesModule,
    ReportsModule,
    IlmModule,
    ObservabilityModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
