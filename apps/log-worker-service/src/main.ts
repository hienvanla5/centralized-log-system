import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { WinstonJsonLogger } from './infrastructure/logger/winston.logger';
import { WorkerModule } from './worker.module';

async function bootstrap(): Promise<void> {
  const logger = new WinstonJsonLogger('log-worker-service');
  const app = await NestFactory.createApplicationContext(WorkerModule, {
    logger,
  });

  // Flush pending Elasticsearch bulk buffer & disconnect Kafka consumer cleanly on SIGTERM/SIGINT
  app.enableShutdownHooks();

  logger.log(
    'CSLA log-worker-service (Cold Path: Parse -> Mask PII -> Bulk ES / DLQ) started successfully',
    'Bootstrap',
  );
}

bootstrap().catch((err) => {
  console.error('[CSLA log-worker-service] Failed to bootstrap:', err);
  process.exit(1);
});
