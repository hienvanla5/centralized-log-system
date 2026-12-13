import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { IlmController } from './ilm.controller';
import { IlmService } from './ilm.service';

@Module({
  imports: [AuthModule],
  controllers: [IlmController],
  providers: [IlmService],
  exports: [IlmService],
})
export class IlmModule {}
