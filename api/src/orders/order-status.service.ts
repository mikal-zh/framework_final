import { ConflictException, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Order, OrderStatus, Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import {
  OrderStatusChangedEvent,
  SHOP_EVENTS,
  StockLowEvent,
} from '../events/shop-events';
import { PrismaService } from '../prisma/prisma.service';
import { StockAlertService } from '../products/stock-alert.service';
import { assertStatusTransition } from './order-status-transitions';

/**
 * Applies a status change to an order. Shared by the customer cancellation and the seller
 * status update, so both follow exactly the same rules:
 * state machine check, history entry, stock restoration on cancel, event after commit.
 */
@Injectable()
export class OrderStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stockAlertService: StockAlertService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Moves an order to a new status.
   *
   * The update is conditional on the status read before (`WHERE status = <old status>`):
   * if someone else changed the order in the meantime, nothing is written and 409 is returned.
   *
   * @param order - Order to change (already checked to belong to the actor).
   * @param toStatus - Requested status.
   * @param actor - User asking for the change; their role selects the allowed transitions.
   * @throws ConflictException if the transition is not allowed or the order changed concurrently.
   */
  async changeStatus(
    order: Order,
    toStatus: OrderStatus,
    actor: AuthenticatedUser,
  ): Promise<void> {
    assertStatusTransition(order.status, toStatus, actor.role);
    const stockLowEvents = await this.prisma.$transaction(
      async (transaction) => {
        const updateResult = await transaction.order.updateMany({
          where: { id: order.id, status: order.status },
          data: { status: toStatus },
        });
        if (updateResult.count === 0) {
          throw new ConflictException(
            'The order was modified by someone else, please reload it',
          );
        }
        await transaction.orderStatusHistory.create({
          data: {
            orderId: order.id,
            fromStatus: order.status,
            toStatus,
            changedById: actor.id,
          },
        });
        return toStatus === OrderStatus.CANCELLED
          ? this.restoreStock(transaction, order.id)
          : [];
      },
    );
    this.eventEmitter.emit(
      SHOP_EVENTS.orderStatusChanged,
      new OrderStatusChangedEvent(order.id, order.status, toStatus),
    );
    this.stockAlertService.emitStockLowEvents(stockLowEvents);
  }

  /**
   * Gives the units of a cancelled order back to the stock and lowers the popularity counter.
   * The low stock marker is re-evaluated, so a product back above the threshold can alert again later.
   *
   * @param transaction - Running transaction.
   * @param orderId - Cancelled order.
   * @returns Low stock events to emit after commit (normally none, since stock goes up).
   */
  private async restoreStock(
    transaction: Prisma.TransactionClient,
    orderId: string,
  ): Promise<(StockLowEvent | null)[]> {
    const orderItems = await transaction.orderItem.findMany({
      where: { orderId },
      orderBy: { productId: 'asc' },
    });
    const stockLowEvents: (StockLowEvent | null)[] = [];
    for (const orderItem of orderItems) {
      await transaction.product.update({
        where: { id: orderItem.productId },
        data: {
          stockQuantity: { increment: orderItem.quantity },
          soldCount: { decrement: orderItem.quantity },
        },
      });
      stockLowEvents.push(
        await this.stockAlertService.evaluateStockLevel(
          transaction,
          orderItem.productId,
        ),
      );
    }
    return stockLowEvents;
  }
}
