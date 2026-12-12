import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Admin, Kafka, logLevel } from 'kafkajs';
import { resolveKafkaBrokers } from './env-resolver';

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
    const brokers = resolveKafkaBrokers(this.configService);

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
