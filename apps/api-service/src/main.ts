import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { API_PREFIX } from '@csla/shared';
import { AppModule } from './app.module';
import { WinstonJsonLogger } from './infrastructure/logger/winston.logger';

async function bootstrap(): Promise<void> {
  const logger = new WinstonJsonLogger('api-service');
  const app = await NestFactory.create(AppModule, { logger });

  const normalizedPrefix = API_PREFIX.replace(/^\//, '');
  app.setGlobalPrefix(normalizedPrefix);
  app.enableCors({
    origin: true,
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.enableShutdownHooks();

  const port = Number(process.env.API_PORT || 4000);
  await app.listen(port);
  logger.log(`CSLA api-service listening on http://localhost:${port}/${normalizedPrefix}`);
}

void bootstrap();
