import { OrderStatus } from '@prisma/client';

/**
 * Names and payloads of the domain events emitted by the business services.
 * Services only emit events; the notifications module listens to them and sends emails.
 * This keeps orders and products independent from the email module.
 */
export const SHOP_EVENTS = {
  orderPlaced: 'order.placed',
  orderStatusChanged: 'order.status-changed',
  stockLow: 'stock.low',
} as const;

export class OrderPlacedEvent {
  constructor(public readonly orderId: string) {}
}

export class OrderStatusChangedEvent {
  constructor(
    public readonly orderId: string,
    public readonly fromStatus: OrderStatus,
    public readonly toStatus: OrderStatus,
  ) {}
}

export class StockLowEvent {
  constructor(
    public readonly productId: string,
    public readonly stockQuantity: number,
  ) {}
}
