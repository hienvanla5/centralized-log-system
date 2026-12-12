import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from '@elastic/elasticsearch';
import { resolveElasticsearchUrl } from './env-resolver';

/**
 * GoF Singleton Provider for Elasticsearch 8.x Cold Path Bulk Indexing (ADR-03).
 */
@Injectable()
export class ElasticsearchClientService implements OnModuleDestroy {
  private readonly logger = new Logger(ElasticsearchClientService.name);
  public readonly client: Client;

  constructor(configService: ConfigService) {
    const node = resolveElasticsearchUrl(configService);
    this.client = new Client({
      node,
      requestTimeout: 15000,
    });
    this.logger.log(`Initialized Elasticsearch client targeting ${node}`);
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.close();
  }
}
