import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { KafkaLagCollector } from './kafka-lag.collector';
import { ObservabilityController } from './observability.controller';
import { ObservabilityService } from './observability.service';
import { StorageHealthCollector } from './storage-health.collector';

@Module({
  imports: [AuthModule],
  controllers: [ObservabilityController],
  providers: [KafkaLagCollector, StorageHealthCollector, ObservabilityService],
  exports: [ObservabilityService],
})
export class ObservabilityModule {}
