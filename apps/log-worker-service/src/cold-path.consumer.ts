import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Consumer, Kafka, logLevel } from 'kafkajs';
import {
  DeadLetterEvent,
  KAFKA_CONSUMER_GROUPS,
  KAFKA_TOPICS,
  PiiMasker,
} from '@csla/shared';
import { DlqProducer } from './dlq.producer';
import { ElasticsearchBulkWriter } from './es-bulk.writer';
import { resolveKafkaBrokers } from './infrastructure/clients/env-resolver';
import { ParserFactory } from './parsers/parser.factory';
import { LogParseError } from './parsers/parser.interface';

/**
 * Stateless Cold Path Kafka Consumer (STR-014 / STR-016 / STR-017).
 * - Consumer Group: `log-worker-cold-path-group` (independent from Hot Path per ADR-02).
 * - Failover tuning: `sessionTimeout=9000ms`, `heartbeatInterval=2500ms`, `rebalanceTimeout=12000ms`
 *   ensuring partition rebalance <= 15s on worker crash with 0% log loss (TC-NFR02).
 * - Pipeline order: Parse (Factory/Strategy) -> PiiMasker (100% masked) -> Bulk ES / DLQ -> Commit Offset.
 */
@Injectable()
export class ColdPathKafkaConsumer implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ColdPathKafkaConsumer.name);
  private readonly kafka: Kafka;
  private readonly consumer: Consumer;
  private readonly fromBeginning: boolean;
  private running = false;

  constructor(
    private readonly configService: ConfigService,
    private readonly parserFactory: ParserFactory,
    private readonly dlqProducer: DlqProducer,
    private readonly bulkWriter: ElasticsearchBulkWriter,
  ) {
    const brokers = resolveKafkaBrokers(configService);
    const workerId = process.env.HOSTNAME || `worker-${process.pid}`;
    this.fromBeginning =
      configService.get<string>('WORKER_KAFKA_FROM_BEGINNING', 'true') !== 'false';

    this.kafka = new Kafka({
      clientId: `csla-log-worker-${workerId}`,
      brokers,
      logLevel: logLevel.WARN,
    });

    // Failover <= 15s tuning (apps/log-worker-service/AGENTS.md & TC-NFR02)
    this.consumer = this.kafka.consumer({
      groupId: KAFKA_CONSUMER_GROUPS.LOG_WORKER_COLD_PATH,
      sessionTimeout: 9000,
      heartbeatInterval: 2500,
      rebalanceTimeout: 12000,
      maxWaitTimeInMs: 250,
    });

    this.logger.log(
      `Configured ColdPathKafkaConsumer group="${KAFKA_CONSUMER_GROUPS.LOG_WORKER_COLD_PATH}" (sessionTimeout=9000ms, heartbeat=2500ms) brokers=[${brokers.join(', ')}]`,
    );
  }

  async onModuleInit(): Promise<void> {
    let rebalanceStartedAtMs: number | null = null;

    this.consumer.on(this.consumer.events.REBALANCING, () => {
      rebalanceStartedAtMs = Date.now();
      this.logger.warn('[REBALANCING] Kafka Consumer Group rebalance triggered');
    });

    this.consumer.on(this.consumer.events.GROUP_JOIN, ({ payload }) => {
      const elapsedMs = rebalanceStartedAtMs ? Date.now() - rebalanceStartedAtMs : payload.duration;
      rebalanceStartedAtMs = null;
      const assigned = payload.memberAssignment?.[KAFKA_TOPICS.RAW_LOGS] || [];
      this.logger.log(
        `[GROUP_JOIN] Rebalance complete in ${elapsedMs}ms | Member=${payload.memberId} | Leader=${payload.isLeader} | AssignedPartitions=[${assigned.join(',')}]`,
      );
    });

    await this.consumer.connect();
    await this.consumer.subscribe({
      topic: KAFKA_TOPICS.RAW_LOGS,
      fromBeginning: this.fromBeginning,
    });

    this.running = true;
    void this.consumer
      .run({
        autoCommit: false,
        eachBatchAutoResolve: false,
        partitionsConsumedConcurrently: 3,
        eachBatch: async ({
          batch,
          resolveOffset,
          heartbeat,
          isRunning,
          isStale,
        }) => {
          const dlqBatch: DeadLetterEvent[] = [];
          let lastResolvedOffset: string | null = null;
          let processedInBatch = 0;

          for (const message of batch.messages) {
            if (!isRunning() || isStale()) break;
            processedInBatch += 1;

            const rawPayload = message.value ? message.value.toString('utf8') : '';
            const kafkaTsIso = message.timestamp
              ? new Date(Number(message.timestamp)).toISOString()
              : undefined;

            try {
              const normalized = this.parserFactory.parse(rawPayload, kafkaTsIso);
              // Mandatory PII redaction before disk buffer (BR-04 / TC-F02)
              const maskedDoc = PiiMasker.maskDocument(normalized);
              // Deterministic Kafka coordinates prevent duplicate ES writes on rebalance replay
              const docId = `${batch.topic}-${batch.partition}-${message.offset}`;
              await this.bulkWriter.enqueue(maskedDoc, docId);
            } catch (err) {
              const reason =
                err instanceof LogParseError
                  ? err.reason
                  : `Unexpected parse error: ${(err as Error).message}`;
              dlqBatch.push({
                rawPayload: rawPayload.slice(0, 4096),
                errorReason: reason,
                failedAt: new Date().toISOString(),
                sourceTopic: batch.topic,
                sourcePartition: batch.partition,
                sourceOffset: message.offset,
              });
            }

            lastResolvedOffset = message.offset;
            if (processedInBatch % 500 === 0) {
              await heartbeat();
            }
          }

          // Persist both DLQ failures and valid ES bulk buffer BEFORE committing Kafka offsets
          // Guarantees at-least-once / 0% log loss if worker crashes mid-batch (TC-NFR02)
          if (dlqBatch.length > 0) {
            await this.dlqProducer.publishBatch(dlqBatch);
          }
          await this.bulkWriter.flush();

          if (lastResolvedOffset !== null) {
            resolveOffset(lastResolvedOffset);
            const nextOffset = (BigInt(lastResolvedOffset) + 1n).toString();
            await this.consumer.commitOffsets([
              {
                topic: batch.topic,
                partition: batch.partition,
                offset: nextOffset,
              },
            ]);
          }
          await heartbeat();
        },
      })
      .catch((err) => {
        if (this.running) {
          this.logger.error(`ColdPathKafkaConsumer fatal loop error: ${(err as Error).message}`);
        }
      });

    this.logger.log(
      `ColdPathKafkaConsumer listening on topic="${KAFKA_TOPICS.RAW_LOGS}" (fromBeginning=${this.fromBeginning})`,
    );
  }

  async onModuleDestroy(): Promise<void> {
    this.running = false;
    try {
      await this.consumer.disconnect();
      this.logger.log('Disconnected ColdPathKafkaConsumer gracefully');
    } catch (err) {
      this.logger.warn(`Error disconnecting ColdPathKafkaConsumer: ${(err as Error).message}`);
    }
  }
}
