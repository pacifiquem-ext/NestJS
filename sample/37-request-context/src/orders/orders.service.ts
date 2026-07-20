import { Injectable, NotFoundException } from '@nestjs/common';
import { RequestMeta } from '../common/request-meta';
import { AuditService } from './audit.service';
import { CreateOrderDto } from './dto/create-order.dto';

export interface Order {
  id: number;
  tenantId: string;
  name: string;
  description?: string;
  createdBy?: string;
  requestId: string;
}

/**
 * Default-scoped service. Tenant filtering and audit metadata come from the
 * RequestMeta argument that the controller (and every intermediate caller)
 * must pass through.
 */
@Injectable()
export class OrdersService {
  private nextId = 1;
  private readonly orders: Order[] = [];

  constructor(private readonly audit: AuditService) {}

  findAll(meta: RequestMeta): Order[] {
    this.audit.record(meta, 'orders.findAll');
    return this.orders
      .filter(order => order.tenantId === meta.tenantId)
      .map(order => ({ ...order, requestId: meta.requestId }));
  }

  findOne(meta: RequestMeta, id: number): Order {
    const order = this.orders.find(
      item => item.id === id && item.tenantId === meta.tenantId,
    );
    if (!order) {
      throw new NotFoundException(`Order #${id} not found for this tenant`);
    }
    this.audit.record(meta, 'orders.findOne', { id });
    return { ...order, requestId: meta.requestId };
  }

  create(meta: RequestMeta, dto: CreateOrderDto): Order {
    const order: Order = {
      id: this.nextId++,
      tenantId: meta.tenantId!,
      name: dto.name,
      description: dto.description,
      createdBy: meta.userId,
      requestId: meta.requestId,
    };
    this.orders.push(order);
    this.audit.record(meta, 'orders.create', {
      id: order.id,
      name: order.name,
    });
    return order;
  }

  /** Used by e2e tests to reset in-memory state. */
  clear(): void {
    this.orders.length = 0;
    this.nextId = 1;
  }
}
