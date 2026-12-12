import { Global, Module } from '@nestjs/common';
import { ElasticsearchClientService } from './elasticsearch.service';
import { RedisService } from './redis.service';

@Global()
@Module({
  providers: [RedisService, ElasticsearchClientService],
  exports: [RedisService, ElasticsearchClientService],
})
export class InfrastructureModule {}
