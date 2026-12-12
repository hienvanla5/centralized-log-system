import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { AlertNotificationPayload, PiiMasker } from '@csla/shared';
import {
  INotificationChannel,
  NotificationDeliveryResult,
} from './notification-channel.interface';

/**
 * GoF Adapter implementing INotificationChannel for SMTP Email (STR-009).
 * Serves as parallel channel (`BOTH`) and automatic fallback when Telegram fails (R5).
 */
@Injectable()
export class EmailChannel implements INotificationChannel {
  public readonly channelName = 'EMAIL' as const;
  private readonly logger = new Logger(EmailChannel.name);
  private readonly smtpHost: string;
  private readonly smtpPort: number;
  private readonly smtpSecure: boolean;
  private readonly smtpUser: string;
  private readonly smtpPass: string;
  private readonly smtpFrom: string;
  private readonly alertTo: string;
  private transporter: nodemailer.Transporter | null = null;

  constructor(private readonly configService: ConfigService) {
    this.smtpHost = (this.configService.get<string>('SMTP_HOST') || '').trim();
    this.smtpPort = Number(this.configService.get<string>('SMTP_PORT', '587')) || 587;
    this.smtpSecure = this.configService.get<string>('SMTP_SECURE', 'false') === 'true';
    this.smtpUser = (this.configService.get<string>('SMTP_USER') || '').trim();
    this.smtpPass = (this.configService.get<string>('SMTP_PASS') || '').trim();
    this.smtpFrom = this.configService.get<string>('SMTP_FROM', 'csla-alerts@example.com');
    this.alertTo = this.configService.get<string>('ALERT_EMAIL_TO', 'sre-oncall@example.com');

    if (this.isConfigured()) {
      this.transporter = nodemailer.createTransport({
        host: this.smtpHost,
        port: this.smtpPort,
        secure: this.smtpSecure,
        auth: this.smtpUser ? { user: this.smtpUser, pass: this.smtpPass } : undefined,
        connectionTimeout: 8000,
      });
    }
  }

  isConfigured(): boolean {
    return Boolean(this.smtpHost && this.alertTo);
  }

  async send(alert: AlertNotificationPayload): Promise<NotificationDeliveryResult> {
    const originMs = Date.parse(alert.originTimestamp);
    const computeLatency = () =>
      Number.isNaN(originMs) ? alert.latencyMs : Math.max(0, Date.now() - originMs);

    if (!this.isConfigured() || !this.transporter) {
      const latencyMs = computeLatency();
      this.logger.warn(
        `[Email SKIPPED] SMTP_HOST not configured for Incident=${alert.incidentId} (deepLink=${alert.deepLinkUrl})`,
      );
      return {
        channel: 'EMAIL',
        delivered: false,
        skipped: true,
        deliveryLatencyMs: latencyMs,
        error: 'SMTP_HOST not configured',
      };
    }

    const safeMsg = PiiMasker.maskText(alert.message).slice(0, 1000);
    const info = await this.transporter.sendMail({
      from: this.smtpFrom,
      to: this.alertTo,
      subject: `[CSLA ${alert.severity}] ${alert.ruleName} — ${alert.serviceName} (${alert.host})`,
      html: `
        <div style="font-family: Arial, sans-serif; color: #1E293B; max-width: 640px;">
          <h2 style="color: #DC2626; margin-bottom: 8px;">[CSLA ALERT — ${alert.severity}] ${alert.ruleName}</h2>
          <table style="border-collapse: collapse; width: 100%; margin-bottom: 16px;">
            <tr><td style="padding: 6px; font-weight: bold;">Incident ID</td><td style="padding: 6px;">${alert.incidentId}</td></tr>
            <tr><td style="padding: 6px; font-weight: bold;">Service</td><td style="padding: 6px;">${alert.serviceName}</td></tr>
            <tr><td style="padding: 6px; font-weight: bold;">Host</td><td style="padding: 6px;">${alert.host}</td></tr>
            <tr><td style="padding: 6px; font-weight: bold;">Error Code</td><td style="padding: 6px;">${alert.errorCode || 'N/A'}</td></tr>
            <tr><td style="padding: 6px; font-weight: bold;">Trace ID</td><td style="padding: 6px;">${alert.traceId}</td></tr>
            <tr><td style="padding: 6px; font-weight: bold;">Latency</td><td style="padding: 6px;">${alert.latencyMs} ms</td></tr>
            <tr><td style="padding: 6px; font-weight: bold;">Origin Time</td><td style="padding: 6px;">${alert.originTimestamp}</td></tr>
          </table>
          <pre style="background: #F1F5F9; padding: 12px; border-radius: 8px; overflow-x: auto;">${safeMsg}</pre>
          <p style="margin-top: 16px;">
            <a href="${alert.deepLinkUrl}" style="background: #2563EB; color: #FFFFFF; padding: 10px 16px; border-radius: 8px; text-decoration: none; font-weight: bold;">
              Mở Log Explorer (&lt;= 3 clicks)
            </a>
          </p>
        </div>
      `,
    });

    const deliveryLatencyMs = computeLatency();
    this.logger.log(
      `[Email SENT] Incident=${alert.incidentId} | To=${this.alertTo} | Latency=${deliveryLatencyMs}ms | MsgId=${info.messageId}`,
    );

    return {
      channel: 'EMAIL',
      delivered: true,
      deliveryLatencyMs,
      externalMessageId: info.messageId,
    };
  }
}
