import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Admin, Kafka, logLevel } from 'kafkajs';

/**
 * GoF Singleton Provider for KafkaJS Admin Client (Consumer Lag & Topic Metadata).
 */
@Injectable()
export class KafkaAdminService implements OnModuleDestroy {
  private readonly logger = new Logger(KafkaAdminService.name);
  private readonly kafka: Kafka;
  private readonly admin: Admin;
  private connected = false;

  constructor(private readonly configService: ConfigService) {
    const brokersRaw =
      this.configService.get<string>('KAFKA_BROKERS') ||
      this.configService.get<string>('KAFKA_HOST_BROKERS') ||
      'localhost:29092';
    const brokers = brokersRaw
      .split(',')
      .map((b) => b.trim())
      .filter(Boolean);

    this.kafka = new Kafka({
      clientId: 'csla-api-service-admin',
      brokers,
      logLevel: logLevel.WARN,
    });
    this.admin = this.kafka.admin();
    this.logger.log(`Configured Kafka Admin targeting [${brokers.join(', ')}]`);
  }

  async getAdmin(): Promise<Admin> {
    if (!this.connected) {
      await this.admin.connect();
      this.connected = true;
    }
    return this.admin;
  }

  async isHealthy(): Promise<boolean> {
    try {
      const admin = await this.getAdmin();
      await admin.listTopics();
      return true;
    } catch {
      this.connected = false;
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.connected) {
      await this.admin.disconnect();
      this.connected = false;
    }
  }
}
