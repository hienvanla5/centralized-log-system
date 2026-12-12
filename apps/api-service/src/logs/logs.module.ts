import { Module } from '@nestjs/common';
import { ElasticsearchSearchAdapter } from './elasticsearch-search.adapter';
import { LogsController } from './logs.controller';
import { LogsService } from './logs.service';

@Module({
  controllers: [LogsController],
  providers: [ElasticsearchSearchAdapter, LogsService],
  exports: [LogsService, ElasticsearchSearchAdapter],
})
export class LogsModule {}
