import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { NotificationsService } from './application/notifications.service';
import { NotificationsController } from './interfaces/http/notifications.controller';

@Module({
  imports: [AuditModule],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
