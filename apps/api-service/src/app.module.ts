import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { InfrastructureModule } from './infrastructure/clients/infrastructure.module';
import { HealthController } from './presentation/health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
    }),
    InfrastructureModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
