import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ColdPathKafkaConsumer } from './cold-path.consumer';
import { DlqProducer } from './dlq.producer';
import { ElasticsearchBulkWriter } from './es-bulk.writer';
import { InfrastructureModule } from './infrastructure/clients/infrastructure.module';
import { ParserFactory } from './parsers/parser.factory';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
    }),
    InfrastructureModule,
  ],
  providers: [
    ParserFactory,
    DlqProducer,
    ElasticsearchBulkWriter,
    ColdPathKafkaConsumer,
  ],
})
export class WorkerModule {}
