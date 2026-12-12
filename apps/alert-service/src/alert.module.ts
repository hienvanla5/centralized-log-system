import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EmailChannel } from './channels/email.channel';
import { NotificationDispatcher } from './channels/notification.dispatcher';
import { TelegramChannel } from './channels/telegram.channel';
import { DedupService } from './dedup.service';
import { HotPathKafkaConsumer } from './hot-path.consumer';
import { InfrastructureModule } from './infrastructure/clients/infrastructure.module';
import { RuleEngineService } from './rule-engine.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
    }),
    InfrastructureModule,
  ],
  providers: [
    RuleEngineService,
    DedupService,
    TelegramChannel,
    EmailChannel,
    NotificationDispatcher,
    HotPathKafkaConsumer,
  ],
})
export class AlertModule {}
