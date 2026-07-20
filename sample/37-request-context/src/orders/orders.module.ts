import { Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  controllers: [OrdersController],
  providers: [OrdersService, AuditService],
  exports: [OrdersService, AuditService],
})
export class OrdersModule {}
