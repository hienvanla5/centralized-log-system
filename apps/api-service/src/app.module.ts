import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { IncidentsModule } from './incidents/incidents.module';
import { InfrastructureModule } from './infrastructure/clients/infrastructure.module';
import { LogsModule } from './logs/logs.module';
import { HealthController } from './presentation/health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
    }),
    InfrastructureModule,
    AuditModule,
    AuthModule,
    LogsModule,
    IncidentsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
