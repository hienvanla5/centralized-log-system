import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, Partitioners, Producer, logLevel } from 'kafkajs';
import { DeadLetterEvent, KAFKA_TOPICS, REDIS_KEYS } from '@csla/shared';
import { resolveKafkaBrokers } from './infrastructure/clients/env-resolver';
import { RedisService } from './infrastructure/clients/redis.service';

/**
 * Fault-Isolated Dead-Letter Queue Producer (STR-016 / BR-05 / TC-NFR05).
 * Routes 100% of malformed/unparseable log payloads to `dead-letter-queue` topic
 * and increments Redis `metrics:dlq_count` & `metrics:parse_error_count` counters
 * without ever crashing the main Cold Path worker stream.
 */
@Injectable()
export class DlqProducer implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DlqProducer.name);
  private readonly kafka: Kafka;
  private readonly producer: Producer;
  private connected = false;

  constructor(
    private readonly configService: ConfigService,
    private readonly redis: RedisService,
  ) {
    const brokers = resolveKafkaBrokers(configService);
    this.kafka = new Kafka({
      clientId: 'csla-log-worker-dlq',
      brokers,
      logLevel: logLevel.WARN,
    });
    this.producer = this.kafka.producer({
      allowAutoTopicCreation: false,
      createPartitioner: Partitioners.DefaultPartitioner,
      retry: { retries: 5, initialRetryTime: 150 },
    });
  }

  async onModuleInit(): Promise<void> {
    await this.producer.connect();
    this.connected = true;
    this.logger.log(`DlqProducer connected targeting topic="${KAFKA_TOPICS.DEAD_LETTER_QUEUE}"`);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.connected) {
      await this.producer.disconnect();
      this.connected = false;
      this.logger.log('DlqProducer disconnected gracefully');
    }
  }

  async publishBatch(events: DeadLetterEvent[]): Promise<void> {
    if (events.length === 0) return;

    try {
      if (!this.connected) {
        await this.producer.connect();
        this.connected = true;
      }

      await this.producer.send({
        topic: KAFKA_TOPICS.DEAD_LETTER_QUEUE,
        acks: 1,
        messages: events.map((ev) => ({
          key: `${ev.sourceTopic}:${ev.sourcePartition ?? 0}`,
          value: JSON.stringify(ev),
        })),
      });

      const pipe = this.redis.client.pipeline();
      pipe.incrby(REDIS_KEYS.METRICS_DLQ_COUNT, events.length);
      pipe.incrby(REDIS_KEYS.METRICS_PARSE_ERROR_COUNT, events.length);
      await pipe.exec();

      this.logger.warn(
        `Routed ${events.length} malformed log(s) to ${KAFKA_TOPICS.DEAD_LETTER_QUEUE} (sample reason: ${events[0].errorReason})`,
      );
    } catch (err) {
      this.logger.error(
        `Failed publishing ${events.length} record(s) to DLQ: ${(err as Error).message}`,
      );
    }
  }
}
