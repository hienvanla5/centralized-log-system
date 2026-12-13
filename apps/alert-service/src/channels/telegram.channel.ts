import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AlertNotificationPayload, PiiMasker } from '@csla/shared';
import {
  INotificationChannel,
  NotificationDeliveryResult,
} from './notification-channel.interface';

/**
 * GoF Adapter implementing INotificationChannel for Telegram Bot HTTPS API (STR-008).
 * Delivers real-time alerts (<= 30s, TC-NFR01) with latency telemetry & Deep-link URL (<= 3 clicks, NFR-09).
 */
@Injectable()
export class TelegramChannel implements INotificationChannel {
  public readonly channelName = 'TELEGRAM' as const;
  private readonly logger = new Logger(TelegramChannel.name);
  private readonly botToken: string;
  private readonly chatId: string;

  constructor(private readonly configService: ConfigService) {
    this.botToken = (this.configService.get<string>('TELEGRAM_BOT_TOKEN') || '').trim();
    this.chatId = (this.configService.get<string>('TELEGRAM_CHAT_ID') || '').trim();
  }

  isConfigured(): boolean {
    return Boolean(this.botToken && this.chatId);
  }

  async send(alert: AlertNotificationPayload): Promise<NotificationDeliveryResult> {
    const originMs = Date.parse(alert.originTimestamp);
    const computeLatency = () =>
      Number.isNaN(originMs) ? alert.latencyMs : Math.max(0, Date.now() - originMs);

    if (!this.isConfigured()) {
      const latencyMs = computeLatency();
      this.logger.warn(
        JSON.stringify({
          event: 'TELEGRAM_NOT_CONFIGURED_DRY_RUN',
          incidentId: alert.incidentId,
          severity: alert.severity,
          serviceName: alert.serviceName,
          host: alert.host,
          errorCode: alert.errorCode,
          latencyMs,
          deepLinkUrl: alert.deepLinkUrl,
        }),
      );
      return {
        channel: 'TELEGRAM',
        delivered: false,
        skipped: true,
        deliveryLatencyMs: latencyMs,
        error: 'TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is empty',
      };
    }

    const text = this.formatHtmlMessage(alert);
    const endpoint = `https://api.telegram.org/bot${this.botToken}/sendMessage`;

    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
          body: JSON.stringify({
            chat_id: this.chatId,
            text,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
          }),
          signal: controller.signal,
        });

        const body = (await response.json()) as {
          ok?: boolean;
          description?: string;
          parameters?: { retry_after?: number };
          result?: { message_id?: number };
        };

        if (response.status === 429 && attempt < 2) {
          const retryAfterSec = Math.min(3, Math.max(1, body.parameters?.retry_after ?? 1));
          this.logger.warn(
            `Telegram API rate-limited (429) for Incident=${alert.incidentId}; retrying in ${retryAfterSec}s...`,
          );
          await new Promise((r) => setTimeout(r, retryAfterSec * 1000));
          continue;
        }

        const deliveryLatencyMs = computeLatency();

        if (!response.ok || !body.ok) {
          const errMsg = body.description || `HTTP ${response.status}`;
          this.logger.error(`Telegram API rejected alert ${alert.incidentId}: ${errMsg}`);
          throw new Error(`Telegram API error: ${errMsg}`);
        }

        const externalMessageId = body.result?.message_id
          ? String(body.result.message_id)
          : undefined;

        this.logger.log(
          `[Telegram SENT] Incident=${alert.incidentId} | Rule="${alert.ruleName}" | Severity=${alert.severity} | Latency=${deliveryLatencyMs}ms | MsgId=${externalMessageId}`,
        );

        return {
          channel: 'TELEGRAM',
          delivered: true,
          deliveryLatencyMs,
          externalMessageId,
        };
      } finally {
        clearTimeout(timeout);
      }
    }

    throw new Error('Telegram delivery exhausted retry attempts');
  }

  private formatHtmlMessage(alert: AlertNotificationPayload): string {
    const icon =
      alert.severity === 'FATAL'
        ? '🚨'
        : alert.severity === 'CRITICAL'
          ? '🔥'
          : '⚠️';
    const safeMsg = this.escapeHtml(PiiMasker.maskText(alert.message).slice(0, 380));

    return [
      `${icon} <b>[CSLA ALERT — ${this.escapeHtml(alert.severity)}]</b>`,
      `<b>Quy tắc:</b> ${this.escapeHtml(alert.ruleName)}`,
      `<b>Dịch vụ:</b> <code>${this.escapeHtml(alert.serviceName)}</code>`,
      `<b>Máy chủ:</b> <code>${this.escapeHtml(alert.host)}</code>`,
      `<b>Mã lỗi:</b> <code>${this.escapeHtml(alert.errorCode || 'N/A')}</code>`,
      `<b>Trace ID:</b> <code>${this.escapeHtml(alert.traceId)}</code>`,
      `<b>Incident ID:</b> <code>${this.escapeHtml(alert.incidentId)}</code>`,
      `<b>Khử trùng lặp:</b> Cửa sổ Redis 60s (đang gom nhóm các lỗi trùng)`,
      `<b>Độ trễ phát hiện:</b> <code>${alert.latencyMs} ms</code>`,
      `<b>Thời điểm gốc:</b> ${this.escapeHtml(alert.originTimestamp)}`,
      ``,
      `<b>Chi tiết:</b>`,
      `<pre>${safeMsg}</pre>`,
      ``,
      `🔎 <b>Điều tra ngay (Deep-link &lt;= 3 clicks):</b>`,
      `${this.escapeHtml(alert.deepLinkUrl)}`,
    ].join('\n');
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
}
