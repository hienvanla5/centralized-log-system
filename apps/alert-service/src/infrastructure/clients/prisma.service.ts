import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import { resolveDatabaseUrl } from './env-resolver';

/**
 * GoF Singleton Provider for PostgreSQL 16 Admin Database (alert_rules & incidents — BR-01).
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(configService: ConfigService) {
    const dbUrl = resolveDatabaseUrl(configService);
    super(dbUrl ? { datasources: { db: { url: dbUrl } } } : undefined);
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.logger.log('Connected to PostgreSQL 16 Admin Database');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
