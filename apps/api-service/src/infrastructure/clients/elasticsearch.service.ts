import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from '@elastic/elasticsearch';

/**
 * GoF Singleton Provider & Adapter for Elasticsearch 8.x Log Storage (ADR-03).
 */
@Injectable()
export class ElasticsearchClientService {
  private readonly logger = new Logger(ElasticsearchClientService.name);
  public readonly client: Client;

  constructor(private readonly configService: ConfigService) {
    const node = this.configService.get<string>('ELASTICSEARCH_URL', 'http://localhost:9200');
    this.client = new Client({
      node,
      requestTimeout: 10000,
    });
    this.logger.log(`Initialized Elasticsearch client targeting ${node}`);
  }

  async isHealthy(): Promise<boolean> {
    try {
      return await this.client.ping();
    } catch {
      return false;
    }
  }
}
