import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/clients/prisma.service';
import { RedisService } from '../../infrastructure/clients/redis.service';
import { ElasticsearchClientService } from '../../infrastructure/clients/elasticsearch.service';
import { KafkaAdminService } from '../../infrastructure/clients/kafka-admin.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly es: ElasticsearchClientService,
    private readonly kafkaAdmin: KafkaAdminService,
  ) {}

  @Get()
  async check() {
    const [postgres, redis, elasticsearch, kafka] = await Promise.all([
      this.prisma.isHealthy(),
      this.redis.isHealthy(),
      this.es.isHealthy(),
      this.kafkaAdmin.isHealthy(),
    ]);

    const allUp = postgres && redis && elasticsearch && kafka;
    return {
      status: allUp ? 'ok' : 'degraded',
      service: 'api-service',
      timestamp: new Date().toISOString(),
      dependencies: {
        postgres,
        redis,
        elasticsearch,
        kafka,
      },
    };
  }
}
