import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AlertModule } from './alert.module';
import { WinstonJsonLogger } from './infrastructure/logger/winston.logger';

async function bootstrap(): Promise<void> {
  const logger = new WinstonJsonLogger('alert-service');
  const app = await NestFactory.createApplicationContext(AlertModule, {
    logger,
  });

  // Ensure graceful Kafka consumer disconnect & DB/Redis cleanup on SIGTERM/SIGINT
  app.enableShutdownHooks();

  logger.log(
    'CSLA alert-service (Hot Path <= 30s) started successfully and is consuming Kafka raw-logs',
    'Bootstrap',
  );
}

bootstrap().catch((err) => {
  console.error('[CSLA alert-service] Failed to bootstrap:', err);
  process.exit(1);
});
