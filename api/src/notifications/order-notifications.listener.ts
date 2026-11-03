import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { OrderStatus, Prisma } from '@prisma/client';
import {
  OrderPlacedEvent,
  OrderStatusChangedEvent,
  SHOP_EVENTS,
} from '../events/shop-events';
import { MailService } from '../mail/mail.service';
import { OrderEmailData } from '../mail/mail.types';
import { PrismaService } from '../prisma/prisma.service';

const NOTIFIED_STATUSES: OrderStatus[] = [
  OrderStatus.SHIPPED,
  OrderStatus.DELIVERED,
  OrderStatus.CANCELLED,
];

const ORDER_WITH_PARTIES = {
  customer: { select: { fullName: true, email: true } },
  seller: { select: { fullName: true, email: true, storeName: true } },
  items: true,
} satisfies Prisma.OrderInclude;

type OrderWithParties = Prisma.OrderGetPayload<{
  include: typeof ORDER_WITH_PARTIES;
}>;

/**
 * Sends the order emails when the order events are emitted.
 *
 * Listeners run asynchronously, after the HTTP response: a slow or failing SMTP server
 * never delays or breaks a checkout. Errors are only logged.
 */
@Injectable()
export class OrderNotificationsListener {
  private readonly logger = new Logger(OrderNotificationsListener.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  /**
   * On `order.placed`: confirmation to the customer and "new order" alert to the seller.
   *
   * @param orderPlacedEvent - Id of the created order.
   */
  @OnEvent(SHOP_EVENTS.orderPlaced, { async: true })
  async handleOrderPlaced(orderPlacedEvent: OrderPlacedEvent): Promise<void> {
    try {
      const order = await this.loadOrder(orderPlacedEvent.orderId);
      const orderEmailData = toOrderEmailData(order);
      await this.mailService.sendOrderConfirmation(
        order.customer.email,
        orderEmailData,
      );
      await this.mailService.sendNewOrderToSeller(
        order.seller.email,
        orderEmailData,
      );
    } catch (error) {
      this.logger.error(
        `Order placed emails failed for ${orderPlacedEvent.orderId}: ${String(error)}`,
      );
    }
  }

  /**
   * On `order.status-changed`: tells the customer when the order is shipped, delivered or cancelled.
   * Intermediate steps (PROCESSING) do not send an email.
   *
   * @param statusChangedEvent - Order id and its old and new status.
   */
  @OnEvent(SHOP_EVENTS.orderStatusChanged, { async: true })
  async handleOrderStatusChanged(
    statusChangedEvent: OrderStatusChangedEvent,
  ): Promise<void> {
    if (!NOTIFIED_STATUSES.includes(statusChangedEvent.toStatus)) {
      return;
    }
    try {
      const order = await this.loadOrder(statusChangedEvent.orderId);
      await this.mailService.sendOrderStatusUpdate(order.customer.email, {
        orderNumber: order.orderNumber,
        customerName: order.customer.fullName,
        storeName: order.seller.storeName ?? order.seller.fullName,
        totalInCents: order.totalInCents,
        status: statusChangedEvent.toStatus,
      });
    } catch (error) {
      this.logger.error(
        `Status email failed for ${statusChangedEvent.orderId}: ${String(error)}`,
      );
    }
  }

  /**
   * Loads an order with everything the emails need.
   *
   * @param orderId - Order id.
   * @returns The order with customer, seller and items.
   */
  private loadOrder(orderId: string): Promise<OrderWithParties> {
    return this.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: ORDER_WITH_PARTIES,
    });
  }
}

/**
 * Extracts the template data shared by the customer and seller order emails.
 *
 * @param order - Order with customer, seller and items.
 * @returns Data for the order email templates.
 */
function toOrderEmailData(order: OrderWithParties): OrderEmailData {
  return {
    orderNumber: order.orderNumber,
    customerName: order.customer.fullName,
    storeName: order.seller.storeName ?? order.seller.fullName,
    totalInCents: order.totalInCents,
    items: order.items.map((item) => ({
      productNameSnapshot: item.productNameSnapshot,
      quantity: item.quantity,
      subtotalInCents: item.subtotalInCents,
    })),
    shippingAddress: {
      recipientName: order.shippingRecipientName,
      street: order.shippingStreet,
      city: order.shippingCity,
      postalCode: order.shippingPostalCode,
    },
  };
}
