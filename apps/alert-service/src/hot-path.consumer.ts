import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Consumer, Kafka, logLevel } from 'kafkajs';
import {
  AlertNotificationPayload,
  KAFKA_CONSUMER_GROUPS,
  KAFKA_TOPICS,
  LogSeverity,
  RawLogEvent,
} from '@csla/shared';
import { NotificationDispatcher } from './channels/notification.dispatcher';
import { DedupService } from './dedup.service';
import { resolveKafkaBrokers } from './infrastructure/clients/env-resolver';
import { HotPathLogEvent, RuleEngineService } from './rule-engine.service';

/**
 * Hot Path Kafka Stream Consumer (STR-004 / ADR-02 / BR-02).
 * Uses independent Consumer Group `alert-hot-path-group` to process `raw-logs`
 * strictly in RAM without waiting for `log-worker-service` or Elasticsearch disk writes.
 */
@Injectable()
export class HotPathKafkaConsumer implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(HotPathKafkaConsumer.name);
  private readonly kafka: Kafka;
  private readonly consumer: Consumer;
  private readonly webPublicUrl: string;
  private readonly fromBeginning: boolean;
  private running = false;

  constructor(
    private readonly configService: ConfigService,
    private readonly ruleEngine: RuleEngineService,
    private readonly dedupService: DedupService,
    private readonly dispatcher: NotificationDispatcher,
  ) {
    const brokers = resolveKafkaBrokers(configService);
    this.webPublicUrl = (
      configService.get<string>('WEB_PUBLIC_URL') || 'http://localhost:3000'
    ).replace(/\/+$/, '');
    this.fromBeginning =
      configService.get<string>('ALERT_KAFKA_FROM_BEGINNING', 'false') === 'true';

    this.kafka = new Kafka({
      clientId: 'csla-alert-service',
      brokers,
      logLevel: logLevel.WARN,
    });

    this.consumer = this.kafka.consumer({
      groupId: KAFKA_CONSUMER_GROUPS.ALERT_HOT_PATH,
      sessionTimeout: 10000,
      heartbeatInterval: 3000,
      maxWaitTimeInMs: 100,
    });

    this.logger.log(
      `Configured HotPathKafkaConsumer group="${KAFKA_CONSUMER_GROUPS.ALERT_HOT_PATH}" brokers=[${brokers.join(', ')}]`,
    );
  }

  async onModuleInit(): Promise<void> {
    await this.consumer.connect();
    await this.consumer.subscribe({
      topic: KAFKA_TOPICS.RAW_LOGS,
      fromBeginning: this.fromBeginning,
    });

    this.running = true;
    // Start batch stream loop in background so Nest bootstrap finishes immediately
    void this.consumer
      .run({
        autoCommit: true,
        eachBatchAutoResolve: true,
        partitionsConsumedConcurrently: 3,
        eachBatch: async ({ batch, heartbeat, isRunning, isStale }) => {
          let processedInBatch = 0;
          for (const message of batch.messages) {
            if (!isRunning() || isStale()) break;
            processedInBatch += 1;
            if (processedInBatch % 500 === 0) {
              await heartbeat();
            }
            if (!message.value) continue;

            const rawText = message.value.toString('utf8');
            const event = this.fastDecodeInMemory(rawText, message.timestamp);
            if (!event) continue;

            const matchedRules = this.ruleEngine.evaluate(event);
            if (matchedRules.length === 0) continue;

            for (const rule of matchedRules) {
              try {
                const decision = await this.dedupService.processMatchedEvent(rule, event);
                if (!decision.shouldNotify) {
                  continue;
                }

                const detectedAt = new Date().toISOString();
                const latencyMs = Math.max(0, Date.now() - event.originEpochMs);
                const deepLinkUrl = this.buildDeepLinkUrl(event);

                const payload: AlertNotificationPayload = {
                  incidentId: decision.incidentId,
                  ruleId: rule.id,
                  ruleName: rule.ruleName,
                  severity: event.severity,
                  host: event.host,
                  serviceName: event.serviceName,
                  errorCode: event.errorCode,
                  traceId: event.traceId,
                  message: event.message,
                  incidentCount: decision.incidentCount,
                  originTimestamp: event.timestamp,
                  detectedAt,
                  latencyMs,
                  deepLinkUrl,
                };

                await this.dispatcher.dispatch(rule.notifyChannel, payload);
              } catch (err) {
                this.logger.error(
                  `Hot Path alert processing error for rule="${rule.ruleName}": ${(err as Error).message}`,
                );
              }
            }
          }
        },
      })
      .catch((err) => {
        if (this.running) {
          this.logger.error(`HotPathKafkaConsumer fatal loop error: ${(err as Error).message}`);
        }
      });

    this.logger.log(
      `HotPathKafkaConsumer listening on topic="${KAFKA_TOPICS.RAW_LOGS}" (fromBeginning=${this.fromBeginning})`,
    );
  }

  async onModuleDestroy(): Promise<void> {
    this.running = false;
    try {
      await this.consumer.disconnect();
      this.logger.log('Disconnected HotPathKafkaConsumer gracefully');
    } catch (err) {
      this.logger.warn(`Error disconnecting HotPathKafkaConsumer: ${(err as Error).message}`);
    }
  }

  /**
   * Constructs Deep-link URL directly targeting Log Explorer with pre-bound query filters (<= 3 clicks, NFR-09).
   */
  buildDeepLinkUrl(event: HotPathLogEvent): string {
    const params = new URLSearchParams({
      host: event.host,
      service: event.serviceName,
      severity: event.severity,
      trace_id: event.traceId,
    });
    return `${this.webPublicUrl}/logs?${params.toString()}`;
  }

  /**
   * Fast zero-disk RAM decoder supporting JSON logs, Fluent Bit `{@timestamp, log}` wrappers,
   * and raw text lines containing FATAL / CRITICAL / ERROR markers.
   */
  fastDecodeInMemory(raw: string, kafkaTimestamp?: string): HotPathLogEvent | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;

    const fallbackEpoch = kafkaTimestamp ? Number(kafkaTimestamp) || Date.now() : Date.now();

    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as RawLogEvent;

        // Unwrap Fluent Bit tail envelope `{"@timestamp":"...","log":"..."}`
        if (
          typeof parsed.log === 'string' &&
          !parsed.service_name &&
          !parsed.severity &&
          !parsed.message
        ) {
          const inner = this.fastDecodeInMemory(
            parsed.log,
            parsed['@timestamp'] ? String(Date.parse(parsed['@timestamp']) || fallbackEpoch) : kafkaTimestamp,
          );
          return inner;
        }

        const severity = this.parseSeverity(parsed.severity);
        const tsString = parsed['@timestamp'] || parsed.timestamp || new Date(fallbackEpoch).toISOString();
        const metadataOrigin =
          parsed.metadata && typeof parsed.metadata.origin_epoch_ms === 'number'
            ? parsed.metadata.origin_epoch_ms
            : undefined;
        const parsedEpoch = Date.parse(tsString);
        const originEpochMs =
          metadataOrigin ?? (Number.isNaN(parsedEpoch) ? fallbackEpoch : parsedEpoch);

        return {
          timestamp: tsString,
          originEpochMs,
          host: parsed.host || 'unknown-host',
          serviceName: parsed.service_name || 'unknown-service',
          severity,
          traceId: parsed.trace_id || 'no-trace',
          errorCode: parsed.error_code ?? null,
          message: parsed.message || parsed.raw || trimmed.slice(0, 500),
        };
      } catch {
        // Malformed JSON is handled by Cold Path DLQ; Hot Path ignores unparseable noise safely.
        return null;
      }
    }

    // Fast scan on raw non-JSON lines (Nginx, Syslog, Multiline) — only extract if severe
    const severityMatch = trimmed.match(/\b(FATAL|CRITICAL|ERROR)\b/i);
    const http5xxMatch = trimmed.match(/"\s+(5\d{2})\s+\d+/);
    if (!severityMatch && !http5xxMatch) {
      return null;
    }

    const severity: LogSeverity = severityMatch
      ? this.parseSeverity(severityMatch[1])
      : 'ERROR';
    const hostMatch = trimmed.match(/\bhost=([^\s]+)/i);
    const serviceMatch = trimmed.match(/\bservice=([^\s]+)/i);
    const traceMatch = trimmed.match(/\btrace_id=([^\s\]]+)/i);
    const errCodeMatch = trimmed.match(/\b(ERR_[A-Z0-9_]+|HTTP_5\d{2})\b/);

    return {
      timestamp: new Date(fallbackEpoch).toISOString(),
      originEpochMs: fallbackEpoch,
      host: hostMatch?.[1] || 'unknown-host',
      serviceName: serviceMatch?.[1] || 'unknown-service',
      severity,
      traceId: traceMatch?.[1] || 'no-trace',
      errorCode: errCodeMatch?.[1] || (http5xxMatch ? `HTTP_${http5xxMatch[1]}` : null),
      message: trimmed.slice(0, 500),
    };
  }

  private parseSeverity(value?: string): LogSeverity {
    const upper = (value || 'INFO').toUpperCase();
    if (upper === 'FATAL' || upper === 'CRITICAL' || upper === 'ERROR' || upper === 'WARN' || upper === 'INFO') {
      return upper;
    }
    return 'INFO';
  }
}
