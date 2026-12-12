import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { RedisService } from './redis.service';
import { ElasticsearchClientService } from './elasticsearch.service';
import { KafkaAdminService } from './kafka-admin.service';

@Global()
@Module({
  providers: [
    PrismaService,
    RedisService,
    ElasticsearchClientService,
    KafkaAdminService,
  ],
  exports: [
    PrismaService,
    RedisService,
    ElasticsearchClientService,
    KafkaAdminService,
  ],
})
export class InfrastructureModule {}
