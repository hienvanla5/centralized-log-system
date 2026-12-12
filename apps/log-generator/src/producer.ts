import fs from 'node:fs';
import path from 'node:path';
import { Kafka, Partitioners, Producer, logLevel } from 'kafkajs';
import { KAFKA_TOPICS } from '@csla/shared';
import { GeneratedLogRecord } from './templates';

export interface SinkStats {
  totalSent: number;
  validSent: number;
  malformedSent: number;
  fatalSent: number;
  byFormat: Record<string, number>;
  startedAtIso: string;
  finishedAtIso: string;
  elapsedMs: number;
  avgRatePerMin: number;
}

export interface LogSink {
  connect(): Promise<void>;
  sendBatch(records: GeneratedLogRecord[]): Promise<void>;
  close(): Promise<void>;
}

/**
 * Resolve Kafka broker list from root .env or process.env, automatically selecting
 * KAFKA_HOST_BROKERS (`localhost:29092`) when executing on Windows/macOS host outside Docker.
 */
export function resolveKafkaBrokers(): string[] {
  const envMap: Record<string, string> = {};
  const rootEnvPath = path.resolve(__dirname, '../../../.env');
  if (fs.existsSync(rootEnvPath)) {
    const raw = fs.readFileSync(rootEnvPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx === -1) continue;
      envMap[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }

  const runningInDocker = fs.existsSync('/.dockerenv');
  const dockerBrokers = process.env.KAFKA_BROKERS || envMap.KAFKA_BROKERS;
  const hostBrokers = process.env.KAFKA_HOST_BROKERS || envMap.KAFKA_HOST_BROKERS;

  let chosen = dockerBrokers || 'localhost:29092';
  if (!runningInDocker && chosen.includes('kafka:9092') && hostBrokers) {
    chosen = hostBrokers;
  }

  return chosen
    .split(',')
    .map((b) => b.trim())
    .filter(Boolean);
}

/**
 * High-throughput micro-batching Kafka Producer (INF-009).
 * Uses `acks: 1` and `${service_name}:${host}` partition keys (R2 mitigation) to sustain >= 100,000 events/min.
 */
export class KafkaBatchSink implements LogSink {
  private readonly kafka: Kafka;
  private readonly producer: Producer;
  private readonly topic: string;
  public readonly brokers: string[];

  constructor(topic: string = KAFKA_TOPICS.RAW_LOGS) {
    this.brokers = resolveKafkaBrokers();
    this.topic = topic;
    this.kafka = new Kafka({
      clientId: 'csla-log-generator',
      brokers: this.brokers,
      logLevel: logLevel.WARN,
    });
    this.producer = this.kafka.producer({
      allowAutoTopicCreation: false,
      createPartitioner: Partitioners.DefaultPartitioner,
      retry: { retries: 5, initialRetryTime: 150 },
    });
  }

  async connect(): Promise<void> {
    await this.producer.connect();
  }

  async sendBatch(records: GeneratedLogRecord[]): Promise<void> {
    if (records.length === 0) return;

    await this.producer.send({
      topic: this.topic,
      acks: 1,
      messages: records.map((rec) => ({
        key: rec.key,
        value: rec.value,
      })),
    });
  }

  async close(): Promise<void> {
    await this.producer.disconnect();
  }
}

/**
 * File-append Sink for Fluent Bit filesystem buffer test (`--mode=file`, TC-F01).
 * Writes single-line log entries into `infra/sample-logs/server.log`.
 */
export class FileLogSink implements LogSink {
  public readonly filePath: string;
  private stream: fs.WriteStream | null = null;

  constructor(customPath?: string) {
    const repoRoot = path.resolve(__dirname, '../../..');
    this.filePath = customPath
      ? path.isAbsolute(customPath)
        ? customPath
        : path.resolve(repoRoot, customPath)
      : path.resolve(repoRoot, 'infra/sample-logs/server.log');
  }

  async connect(): Promise<void> {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    this.stream = fs.createWriteStream(this.filePath, { flags: 'a', encoding: 'utf8' });
  }

  async sendBatch(records: GeneratedLogRecord[]): Promise<void> {
    if (!this.stream || records.length === 0) return;

    // Flatten multiline to single-line escaped payload when appending to tail-watched file
    const chunk =
      records.map((r) => r.value.replace(/\r?\n/g, '\\n')).join('\n') + '\n';

    if (!this.stream.write(chunk)) {
      await new Promise<void>((resolve) => this.stream!.once('drain', resolve));
    }
  }

  async close(): Promise<void> {
    if (!this.stream) return;
    await new Promise<void>((resolve, reject) => {
      this.stream!.end((err?: Error | null) => {
        if (err) reject(err);
        else resolve();
      });
    });
    this.stream = null;
  }
}
