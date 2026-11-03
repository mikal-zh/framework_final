import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma } from '@prisma/client';
import { LOW_STOCK_THRESHOLD } from '../common/constants';
import { SHOP_EVENTS, StockLowEvent } from '../events/shop-events';

/**
 * Decides when a "low stock" alert must be sent, and makes sure it is sent only once.
 *
 * Used in two steps so that no email leaves for a change that is later rolled back:
 * 1. `evaluateStockLevel` runs inside the database transaction that changed the stock;
 * 2. `emitStockLowEvents` runs after the transaction has been committed.
 */
@Injectable()
export class StockAlertService {
  constructor(private readonly eventEmitter: EventEmitter2) {}

  /**
   * Compares the current stock with `LOW_STOCK_THRESHOLD` and updates `lowStockAlertSentAt`:
   * - below the threshold and no alert sent yet → marks the alert as sent and returns an event;
   * - back at or above the threshold → clears the marker so a future drop alerts again.
   *
   * @param transaction - Prisma client of the running transaction (or the plain client).
   * @param productId - Product whose stock just changed.
   * @returns The event to emit after commit, or `null` when no alert is needed.
   */
  async evaluateStockLevel(
    transaction: Prisma.TransactionClient,
    productId: string,
  ): Promise<StockLowEvent | null> {
    const product = await transaction.product.findUniqueOrThrow({
      where: { id: productId },
      select: { stockQuantity: true, lowStockAlertSentAt: true },
    });
    const isLowStock = product.stockQuantity < LOW_STOCK_THRESHOLD;
    if (isLowStock && product.lowStockAlertSentAt === null) {
      await transaction.product.update({
        where: { id: productId },
        data: { lowStockAlertSentAt: new Date() },
      });
      return new StockLowEvent(productId, product.stockQuantity);
    }
    if (!isLowStock && product.lowStockAlertSentAt !== null) {
      await transaction.product.update({
        where: { id: productId },
        data: { lowStockAlertSentAt: null },
      });
    }
    return null;
  }

  /**
   * Emits the `stock.low` events collected during a transaction.
   *
   * @param stockLowEvents - Results of `evaluateStockLevel`; `null` entries are ignored.
   */
  emitStockLowEvents(stockLowEvents: (StockLowEvent | null)[]): void {
    for (const stockLowEvent of stockLowEvents) {
      if (stockLowEvent !== null) {
        this.eventEmitter.emit(SHOP_EVENTS.stockLow, stockLowEvent);
      }
    }
  }
}
