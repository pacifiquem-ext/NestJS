import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { TenantGuard } from '../common/guards/tenant.guard';
import { requestMetaFrom } from '../common/request-meta';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
@UseGuards(TenantGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  findAll(@Req() req: Request) {
    return this.ordersService.findAll(requestMetaFrom(req));
  }

  @Get('meta')
  getMeta(@Req() req: Request) {
    return requestMetaFrom(req);
  }

  @Get('boom')
  boom(): never {
    throw new Error('Intentional failure for request-context demo');
  }

  @Get(':id')
  findOne(@Req() req: Request, @Param('id', ParseIntPipe) id: number) {
    return this.ordersService.findOne(requestMetaFrom(req), id);
  }

  @Post()
  create(@Req() req: Request, @Body() dto: CreateOrderDto) {
    const meta = requestMetaFrom(req);
    return {
      order: this.ordersService.create(meta, dto),
      meta,
    };
  }
}
