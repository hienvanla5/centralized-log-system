import { Injectable, Logger } from '@nestjs/common';
import { AlertChannelType, AlertNotificationPayload, REDIS_KEYS } from '@csla/shared';
import { RedisService } from '../infrastructure/clients/redis.service';
import { EmailChannel } from './email.channel';
import {
  INotificationChannel,
  NotificationDeliveryResult,
} from './notification-channel.interface';
import { TelegramChannel } from './telegram.channel';

/**
 * GoF Strategy Dispatcher with Automatic Fallback (STR-007 / Risk R5).
 * Routes notifications to TELEGRAM, EMAIL, or BOTH. If primary channel fails
 * due to external API/network outage, automatically falls back to secondary channel.
 */
@Injectable()
export class NotificationDispatcher {
  private readonly logger = new Logger(NotificationDispatcher.name);
  private readonly channelMap: Record<'TELEGRAM' | 'EMAIL', INotificationChannel>;

  constructor(
    private readonly telegramChannel: TelegramChannel,
    private readonly emailChannel: EmailChannel,
    private readonly redis: RedisService,
  ) {
    this.channelMap = {
      TELEGRAM: this.telegramChannel,
      EMAIL: this.emailChannel,
    };
  }

  async dispatch(
    channelType: AlertChannelType,
    payload: AlertNotificationPayload,
  ): Promise<NotificationDeliveryResult[]> {
    const results: NotificationDeliveryResult[] = [];

    if (channelType === 'BOTH') {
      const [tgRes, emailRes] = await Promise.all([
        this.safeSend(this.channelMap.TELEGRAM, payload),
        this.safeSend(this.channelMap.EMAIL, payload),
      ]);
      results.push(tgRes, emailRes);
    } else {
      const primaryKey = channelType === 'EMAIL' ? 'EMAIL' : 'TELEGRAM';
      const fallbackKey = primaryKey === 'TELEGRAM' ? 'EMAIL' : 'TELEGRAM';

      const primaryRes = await this.safeSend(this.channelMap[primaryKey], payload);
      results.push(primaryRes);

      // Automatic fallback per Risk R5 mitigation (Table 4.4)
      if (!primaryRes.delivered && this.channelMap[fallbackKey].isConfigured()) {
        this.logger.warn(
          `Primary channel ${primaryKey} failed/unavailable for Incident=${payload.incidentId}; activating fallback channel ${fallbackKey}`,
        );
        const fallbackRes = await this.safeSend(this.channelMap[fallbackKey], payload);
        results.push(fallbackRes);
      }
    }

    // Record observability & Chapter 5 latency metrics on Redis
    const delivered = results.find((r) => r.delivered);
    try {
      const pipe = this.redis.client.pipeline();
      pipe.incr(REDIS_KEYS.METRICS_ALERT_SENT_COUNT);
      if (delivered) {
        pipe.set('metrics:last_alert_latency_ms', String(delivered.deliveryLatencyMs));
        pipe.lpush('metrics:alert_latencies_ms', String(delivered.deliveryLatencyMs));
        pipe.ltrim('metrics:alert_latencies_ms', 0, 99);
        pipe.lpush(
          'metrics:alert_delivery_events',
          JSON.stringify({
            incidentId: payload.incidentId,
            errorCode: payload.errorCode,
            traceId: payload.traceId,
            serviceName: payload.serviceName,
            host: payload.host,
            channel: delivered.channel,
            deliveryLatencyMs: delivered.deliveryLatencyMs,
            externalMessageId: delivered.externalMessageId ?? null,
            deepLinkUrl: payload.deepLinkUrl,
            deliveredAt: new Date().toISOString(),
          }),
        );
        pipe.ltrim('metrics:alert_delivery_events', 0, 99);
      }
      await pipe.exec();
    } catch (err) {
      this.logger.warn(`Failed recording alert metrics to Redis: ${(err as Error).message}`);
    }

    return results;
  }

  private async safeSend(
    channel: INotificationChannel,
    payload: AlertNotificationPayload,
  ): Promise<NotificationDeliveryResult> {
    try {
      return await channel.send(payload);
    } catch (err) {
      const msg = (err as Error).message;
      this.logger.error(
        `Channel ${channel.channelName} error for Incident=${payload.incidentId}: ${msg}`,
      );
      return {
        channel: channel.channelName,
        delivered: false,
        deliveryLatencyMs: payload.latencyMs,
        error: msg,
      };
    }
  }
}
