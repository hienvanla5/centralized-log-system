import { AlertNotificationPayload } from '@csla/shared';

export interface NotificationDeliveryResult {
  channel: 'TELEGRAM' | 'EMAIL';
  delivered: boolean;
  skipped?: boolean;
  deliveryLatencyMs: number;
  externalMessageId?: string;
  error?: string;
}

/**
 * GoF Strategy + Adapter Interface for external alert channels (Table 3.14, OCP/LSP).
 * Every notification adapter implements this contract without modifying AlertDispatcher.
 */
export interface INotificationChannel {
  readonly channelName: 'TELEGRAM' | 'EMAIL';
  isConfigured(): boolean;
  send(alert: AlertNotificationPayload): Promise<NotificationDeliveryResult>;
}
