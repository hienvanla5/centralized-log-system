import fs from 'node:fs';
import { ConfigService } from '@nestjs/config';

export function isRunningInDocker(): boolean {
  return fs.existsSync('/.dockerenv');
}

export function resolveRedisUrl(configService: ConfigService): string {
  const rawUrl = configService.get<string>('REDIS_URL');
  const host = configService.get<string>('REDIS_HOST', 'localhost');
  const port = configService.get<string>('REDIS_PORT', '6379');

  if (!isRunningInDocker()) {
    if (rawUrl && rawUrl.includes('//redis:')) {
      return rawUrl.replace('//redis:', '//localhost:');
    }
    if (!rawUrl && host === 'redis') {
      return `redis://localhost:${port}`;
    }
  }
  return rawUrl || `redis://${host}:${port}`;
}

export function resolveKafkaBrokers(configService: ConfigService): string[] {
  const dockerBrokers = configService.get<string>('KAFKA_BROKERS');
  const hostBrokers = configService.get<string>('KAFKA_HOST_BROKERS');
  let raw = dockerBrokers || 'localhost:29092';

  if (!isRunningInDocker() && raw.includes('kafka:9092') && hostBrokers) {
    raw = hostBrokers;
  }

  return raw
    .split(',')
    .map((b) => b.trim())
    .filter(Boolean);
}

export function resolveElasticsearchUrl(configService: ConfigService): string {
  const rawUrl = configService.get<string>('ELASTICSEARCH_URL', 'http://localhost:9200');
  if (!isRunningInDocker() && rawUrl.includes('//elasticsearch:')) {
    return rawUrl.replace('//elasticsearch:', '//localhost:');
  }
  return rawUrl;
}
